"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CoastArt, SeaScene } from "./CoastArt";
import { copy, type Lang } from "../lib/i18n";
import { idbGet, idbSet } from "../lib/idb";
import { knowledgePack } from "../lib/knowledge";
import type { Extraction, Observation, Synthesis } from "../lib/schema";

type Screen = "home" | "safety" | "capture" | "evidence" | "quest" | "live" | "map" | "restore" | "report";
type Card = Observation & { status: "pending" | "confirmed" | "removed" };

type SavedLog = {
  municipality: string;
  cards: Card[];
  synthesis: Synthesis | null;
  restorationId: string | null;
};

const MUNICIPALITIES = ["", "Romblon", "Magdiwang", "San Fernando", "Cajidiocan", "Other municipality"];

export function QuestApp() {
  const t = (lang: Lang) => copy[lang];
  const [lang, setLang] = useState<Lang>("en");
  const [screen, setScreen] = useState<Screen>("home");
  const [sample, setSample] = useState(false);
  const [municipality, setMunicipality] = useState("");
  const [note, setNote] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(false);
  const [model, setModel] = useState<string | null>(null);
  const [extraction, setExtraction] = useState<Extraction | null>(null);
  const [cards, setCards] = useState<Card[]>([]);
  const [questDone, setQuestDone] = useState(false);
  const [questPick, setQuestPick] = useState<number | null>(null);
  const [synthesis, setSynthesis] = useState<Synthesis | null>(null);
  const [restorationId, setRestorationId] = useState<string | null>(null);
  const [liveCaption, setLiveCaption] = useState("");
  const [liveFallback, setLiveFallback] = useState("");
  const [shareMsg, setShareMsg] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const mediaRecorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const liveStop = useRef<(() => Promise<void>) | null>(null);
  const text = t(lang);

  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    idbGet<SavedLog>("current").then((saved) => {
      if (!saved) return;
      setMunicipality(saved.municipality);
      setCards(saved.cards);
      setSynthesis(saved.synthesis);
      setRestorationId(saved.restorationId);
    }).catch(() => undefined);
    fetch("/api/health").then((res) => res.json()).then((data) => setPreview(!data.geminiConfigured)).catch(() => undefined);
  }, []);

  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file));
    setPreviewUrls(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [files]);

  const confirmed = useMemo(() => cards.filter((card) => card.status === "confirmed"), [cards]);

  async function persist(next: Partial<SavedLog> = {}) {
    const payload: SavedLog = {
      municipality,
      cards,
      synthesis,
      restorationId,
      ...next,
    };
    await idbSet("current", payload).catch(() => undefined);
  }

  function begin(isSample: boolean) {
    setSample(isSample);
    setError("");
    setScreen("safety");
  }

  async function loadSample() {
    const [video, voice] = await Promise.all([
      fetch("/samples/sample-expedition.mp4").then((res) => res.blob()),
      fetch("/samples/filipino-voice.mp3").then((res) => res.blob()),
    ]);
    setFiles([
      new File([video], "sample-expedition.mp4", { type: "video/mp4" }),
      new File([voice], "filipino-voice.mp3", { type: "audio/mpeg" }),
    ]);
    setNote(lang === "fil" ? "Sample: damong-dagat at pawikan sa pampang." : "Sample expedition with seagrass and a turtle on the shore.");
    setMunicipality("Romblon");
  }

  async function analyze() {
    setBusy(true);
    setError("");
    try {
      if (sample && files.length === 0) await loadSample();
      const form = new FormData();
      const outgoing = sample && files.length === 0 ? [] : files;
      if (sample && outgoing.length === 0) {
        const video = await fetch("/samples/sample-expedition.mp4").then((res) => res.blob());
        form.append("media", new File([video], "sample-expedition.mp4", { type: "video/mp4" }));
      } else {
        outgoing.forEach((file) => form.append("media", file));
      }
      form.set("language", lang);
      form.set("note", note);
      form.set("municipality", municipality);
      form.set("sample", sample ? "1" : "0");
      const response = await fetch("/api/analyze", { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Analysis failed");
      setPreview(Boolean(data.preview));
      setModel(data.model ?? null);
      setExtraction(data.extraction);
      setCards((data.extraction.observations as Observation[]).map((obs) => ({ ...obs, status: "pending" })));
      setQuestDone(false);
      setQuestPick(null);
      setScreen("evidence");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Analysis failed";
      setError(message);
      await idbSet("queued", { note, municipality, at: Date.now() }).catch(() => undefined);
    } finally {
      setBusy(false);
    }
  }

  async function connectClues() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/synthesize", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ observations: confirmed, municipality, language: lang }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not connect the clues");
      setSynthesis(data.synthesis);
      setPreview(Boolean(data.preview) || preview);
      setModel(data.model ?? model);
      await persist({ synthesis: data.synthesis, cards });
      setScreen("map");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not connect the clues");
    } finally {
      setBusy(false);
    }
  }

  function download(filename: string, content: string, type: string) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  function exportJson() {
    download("alon-quest-report.json", JSON.stringify({ municipality, confirmed, synthesis, restorationId }, null, 2), "application/json");
  }

  function exportCsv() {
    const rows = [["id", "category", "label", "confidence", "lifeState", "count", "municipality"]];
    confirmed.forEach((card) => {
      rows.push([card.id, card.category, card.label, card.confidence, card.lifeState, String(card.count ?? ""), municipality]);
    });
    download("alon-quest-report.csv", rows.map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(",")).join("\n"), "text/csv");
  }

  async function share() {
    const response = await fetch("/api/community", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        municipality,
        observations: confirmed.map((card) => ({ category: card.category, label: card.label, confidence: card.confidence })),
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      setShareMsg(data.error || "Share failed");
      return;
    }
    await idbSet("share", data);
    setShareMsg(lang === "fil" ? "Naibahagi ang kumpirmadong palatandaan." : "Confirmed clues shared. You can delete this share.");
  }

  async function unshare() {
    const saved = await idbGet<{ id: string; deleteToken: string }>("share");
    if (!saved) return;
    await fetch("/api/community", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(saved),
    });
    setShareMsg(lang === "fil" ? "Binura ang share." : "Share deleted.");
  }

  async function startLive() {
    setLiveFallback("");
    setLiveCaption("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: true });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      const response = await fetch("/api/live-session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ language: lang }),
      });
      const data = await response.json();
      if (data.fallback) {
        setLiveFallback(data.reason || text.liveFallback);
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const { GoogleGenAI, InteractionWebRTCTransport } = await import("@google/genai");
      const audio = new Audio();
      audio.autoplay = true;
      const client = new GoogleGenAI({ apiKey: data.authToken, apiVersion: "v1beta" });
      const session = await client.interactions.connect(
        String(data.interactionId),
        {
          transport: new InteractionWebRTCTransport({ mediaStream: stream, audioElement: audio }),
          api_version: "v1beta",
        },
        { timeout_ms: 30000 },
      );
      const timer = window.setTimeout(() => {
        void stopLive();
      }, 180000);
      liveStop.current = async () => {
        window.clearTimeout(timer);
        try {
          await session.complete();
        } finally {
          stream.getTracks().forEach((track) => track.stop());
        }
      };
      void (async () => {
        const parts = new Map<string, string[]>();
        for await (const event of session.receive()) {
          if (event.event_type === "output.transcript.start" && event.transcript_id) parts.set(event.transcript_id, []);
          if (event.event_type === "output.transcript.delta" && event.transcript_id && event.text && event.transcription_type !== "interim") {
            parts.get(event.transcript_id)?.push(event.text);
            setLiveCaption([...parts.values()].map((item) => item.join("")).join(" "));
          }
          if (event.event_type === "function_call" && "name" in event) {
            setLiveCaption((current) => `${current} Proposed card: ${JSON.stringify(event)}. Confirm it before saving.`);
          }
        }
      })();
    } catch (err) {
      setLiveFallback(err instanceof Error ? err.message : text.liveFallback);
    }
  }

  async function stopLive() {
    await liveStop.current?.();
    liveStop.current = null;
    const media = videoRef.current?.srcObject;
    if (media instanceof MediaStream) media.getTracks().forEach((track) => track.stop());
  }

  async function recordVoice() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    chunks.current = [];
    const recorder = new MediaRecorder(stream);
    mediaRecorder.current = recorder;
    recorder.ondataavailable = (event) => chunks.current.push(event.data);
    recorder.onstop = () => {
      const blob = new Blob(chunks.current, { type: recorder.mimeType || "audio/webm" });
      setFiles((current) => [...current.filter((file) => !file.type.startsWith("audio/")), new File([blob], "voice.webm", { type: blob.type })]);
      stream.getTracks().forEach((track) => track.stop());
    };
    recorder.start();
    window.setTimeout(() => recorder.state === "recording" && recorder.stop(), 20000);
  }

  const activeMedia = files[0];

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <small>{text.studio}</small>
          <h1>{text.title}</h1>
        </div>
        <div className="lang" role="group" aria-label="Language">
          <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")}>English</button>
          <button type="button" aria-pressed={lang === "fil"} onClick={() => setLang("fil")}>Filipino</button>
        </div>
      </header>

      {preview ? <div className="banner sticky" role="status">{text.preview}</div> : null}
      {error ? <div className="banner" role="alert">{error}</div> : null}

      {screen === "home" ? (
        <section className="hero">
          <CoastArt />
          <p>{text.pitch}</p>
          <p className="muted">{text.privacy}</p>
          <div className="actions">
            <button className="primary" type="button" onClick={() => begin(false)}>{text.start}</button>
            <button className="ghost" type="button" onClick={() => begin(true)}>{text.sample}</button>
          </div>
          <p>{text.sampleNote}</p>
        </section>
      ) : null}

      {screen === "safety" ? (
        <section className="panel">
          <h2>{text.safetyTitle}</h2>
          <ul>{text.safety.map((item) => <li key={item}>{item}</li>)}</ul>
          <button className="primary" type="button" onClick={async () => {
            if (sample) await loadSample();
            setScreen("capture");
          }}>{text.continue}</button>
        </section>
      ) : null}

      {screen === "capture" ? (
        <section className="panel">
          <h2>{sample ? text.sample : text.start}</h2>
          {sample ? <p className="chip">Sample media, not a field photograph</p> : null}
          <label htmlFor="municipality">{text.municipality}</label>
          <select id="municipality" value={municipality} onChange={(event) => setMunicipality(event.target.value)}>
            {MUNICIPALITIES.map((item) => <option key={item || "none"} value={item}>{item || "—"}</option>)}
          </select>
          <label htmlFor="photos">{text.photos}</label>
          <input id="photos" type="file" accept="image/*" capture="environment" multiple onChange={(event) => {
            const next = Array.from(event.target.files ?? []).slice(0, 3);
            setFiles((current) => [...next, ...current.filter((file) => !file.type.startsWith("image/"))]);
          }} />
          <label htmlFor="video">{text.video}</label>
          <input id="video" type="file" accept="video/*" capture="environment" onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) setFiles((current) => [...current.filter((item) => !item.type.startsWith("video/")), file]);
          }} />
          <label htmlFor="voice">{text.voice}</label>
          <input id="voice" type="file" accept="audio/*" onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) setFiles((current) => [...current.filter((item) => !item.type.startsWith("audio/")), file]);
          }} />
          <button className="ghost" type="button" onClick={() => void recordVoice()}>{text.voice}</button>
          <label htmlFor="note">{text.note}</label>
          <textarea id="note" rows={3} value={note} onChange={(event) => setNote(event.target.value)} />
          <div className="evidence">
            {previewUrls.map((url, index) => {
              const file = files[index];
              if (file?.type.startsWith("video/")) return <video key={url} src={url} controls playsInline />;
              if (file?.type.startsWith("audio/")) return <audio key={url} src={url} controls />;
              return <img key={url} src={url} alt="" />;
            })}
          </div>
          <button className="primary" type="button" disabled={busy || (!sample && files.length === 0)} onClick={() => void analyze()}>
            {busy ? "…" : text.analyze}
          </button>
        </section>
      ) : null}

      {screen === "evidence" ? (
        <section>
          {extraction?.safetyFlags.map((flag) => <p className="banner" key={flag}>{flag}</p>)}
          {extraction?.transcript ? <p className="panel">{extraction.transcript}</p> : null}
          {cards.filter((card) => card.status !== "removed").map((card) => (
            <article className="card" key={card.id}>
              <div className="chips">
                <span className="chip">{card.category}</span>
                <span className="chip">{card.confidence}</span>
                <span className="chip">{card.lifeState}</span>
                {card.status === "confirmed" ? <span className="chip">{text.confirmed}</span> : null}
                {preview ? <span className="chip">{text.previewCard}</span> : null}
              </div>
              <h2>{card.label}</h2>
              <p>{card.description}</p>
              <p><strong>{text.seen}:</strong> {card.seen}</p>
              <p><strong>{text.said}:</strong> {card.said || "—"}</p>
              <p><strong>{text.inferred}:</strong> {card.inferred}</p>
              {card.evidence[0]?.startSec != null && activeMedia?.type.startsWith("video/") ? (
                <button className="ghost" type="button" onClick={() => {
                  const player = document.querySelector("video");
                  if (player) player.currentTime = card.evidence[0].startSec ?? 0;
                }}>Jump to {card.evidence[0].startSec}s</button>
              ) : null}
              <label>
                Correct the label
                <input value={card.label} onChange={(event) => setCards((current) => current.map((item) => item.id === card.id ? { ...item, label: event.target.value } : item))} />
              </label>
              <div className="row">
                <button className="primary" type="button" onClick={() => setCards((current) => current.map((item) => item.id === card.id ? { ...item, status: "confirmed" } : item))}>{text.confirm}</button>
                <button className="ghost" type="button" onClick={() => setCards((current) => current.map((item) => item.id === card.id ? { ...item, status: "removed" } : item))}>{text.remove}</button>
              </div>
            </article>
          ))}
          {previewUrls[0] && files[0]?.type.startsWith("video/") ? <video className="preview-media" src={previewUrls[0]} controls playsInline /> : null}
          <button className="primary" type="button" onClick={() => setScreen("quest")}>{text.quest}</button>
        </section>
      ) : null}

      {screen === "quest" && extraction ? (
        <section className="panel">
          <h2>{text.quest}</h2>
          <p>{lang === "fil" && extraction.quest.questionFil ? extraction.quest.questionFil : extraction.quest.question}</p>
          <div className="actions">
            {(extraction.quest.choices ?? []).map((choice, index) => (
              <button key={choice} className={questPick === index ? "primary" : "ghost"} type="button" onClick={() => setQuestPick(index)}>{choice}</button>
            ))}
          </div>
          {questPick != null ? (
            <p role="status">
              {questPick === extraction.quest.answerIndex ? text.correct : text.incorrect}{" "}
              {lang === "fil" && extraction.quest.explanationFil ? extraction.quest.explanationFil : extraction.quest.explanation}
            </p>
          ) : null}
          <button className="ghost" type="button" onClick={() => setScreen("live")}>{text.live}</button>
          <button className="primary" type="button" disabled={confirmed.length === 0 || busy} onClick={() => { setQuestDone(true); void connectClues(); }}>
            {text.map}
          </button>
          {questDone ? <p className="sr">Quest complete</p> : null}
        </section>
      ) : null}

      {screen === "live" ? (
        <section className="panel">
          <h2>{text.live}</h2>
          <video ref={videoRef} className="preview-media" playsInline muted />
          <p aria-live="polite">{liveCaption || "Captions appear here."}</p>
          {liveFallback ? <p className="banner">{liveFallback}</p> : null}
          <div className="row">
            <button className="primary" type="button" onClick={() => void startLive()}>{text.liveStart}</button>
            <button className="ghost" type="button" onClick={() => void stopLive()}>Stop</button>
          </div>
          <button className="ghost" type="button" onClick={() => setScreen("quest")}>{text.quest}</button>
        </section>
      ) : null}

      {screen === "map" ? (
        <section>
          <CoastArt />
          <div className="panel">
            <h2>{text.map}</h2>
            <ol>
              {confirmed.map((card) => <li key={card.id}>{card.label} · {municipality || "place not given"}</li>)}
            </ol>
            {knowledgePack.syntheticObservations.map((item) => (
              <p className="chip" key={item.id}>{text.synthetic}</p>
            ))}
          </div>
          {synthesis?.hypotheses.map((hypothesis) => (
            <article className="card" key={hypothesis.title}>
              <h3>{lang === "fil" && hypothesis.titleFil ? hypothesis.titleFil : hypothesis.title}</h3>
              <p>{lang === "fil" && hypothesis.summaryFil ? hypothesis.summaryFil : hypothesis.summary}</p>
              <p><strong>{text.support}:</strong> {hypothesis.supporting.join(" ")}</p>
              <p><strong>{text.against}:</strong> {hypothesis.contradicting.join(" ") || "—"}</p>
              <p>
                {hypothesis.sourceIds.map((id) => {
                  const source = knowledgePack.sources.find((item) => item.id === id);
                  return source ? <a key={id} href={source.url} target="_blank" rel="noreferrer">{source.publisher}: {source.title}</a> : null;
                })}
              </p>
              {preview ? <p className="chip">{text.previewCard}</p> : null}
            </article>
          ))}
          {synthesis ? <p className="panel">{lang === "fil" && synthesis.nextObservationFil ? synthesis.nextObservationFil : synthesis.nextObservation}</p> : null}
          <button className="primary" type="button" onClick={() => setScreen("restore")}>{text.restore}</button>
        </section>
      ) : null}

      {screen === "restore" ? (
        <section>
          <SeaScene restored={Boolean(restorationId)} />
          <div className="panel">
            <h2>{text.restore}</h2>
            <p>{text.drag}</p>
            <div className="actions">
              {knowledgePack.restoration.map((action) => (
                <button
                  key={action.id}
                  className={restorationId === action.id ? "primary" : "ghost"}
                  type="button"
                  draggable
                  onDragStart={(event) => event.dataTransfer.setData("text/plain", action.id)}
                  onClick={() => { setRestorationId(action.id); void persist({ restorationId: action.id }); }}
                >
                  {lang === "fil" ? action.titleFil : action.title} · {text[action.grade as "proven" | "promising" | "experimental"]}
                </button>
              ))}
            </div>
            <div
              className="drop"
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                const id = event.dataTransfer.getData("text/plain");
                setRestorationId(id);
                void persist({ restorationId: id });
              }}
            />
            {restorationId ? (
              <p>{knowledgePack.restoration.find((item) => item.id === restorationId)?.[lang === "fil" ? "whyFil" : "why"]}</p>
            ) : null}
          </div>
          <button className="primary" type="button" onClick={() => setScreen("report")}>{text.export}</button>
        </section>
      ) : null}

      {screen === "report" ? (
        <section className="panel">
          <h2>{text.export}</h2>
          <p>{text.privacy}</p>
          {model ? <p className="muted">Technical details: answered by {model}</p> : null}
          <div className="actions">
            <button className="primary" type="button" onClick={exportCsv}>CSV</button>
            <button className="ghost" type="button" onClick={exportJson}>JSON</button>
            <button className="ghost" type="button" onClick={() => window.print()}>{text.print}</button>
            <button className="ghost" type="button" onClick={() => void share()}>{text.share}</button>
            <button className="ghost" type="button" onClick={() => void unshare()}>{text.unshare}</button>
            <button className="ghost" type="button" onClick={() => { setScreen("safety"); setSample(false); }}>{text.revisit}</button>
          </div>
          {shareMsg ? <p>{shareMsg}</p> : null}
          {confirmed.map((card) => (
            <article className="card" key={card.id}>
              <h3>{card.label}</h3>
              <p>{card.description}</p>
            </article>
          ))}
        </section>
      ) : null}

      <nav className="nav no-print" aria-label="Quest">
        <button type="button" aria-current={screen === "home" ? "page" : undefined} onClick={() => setScreen("home")}>{text.home}</button>
        <button type="button" onClick={() => setScreen(cards.length ? "evidence" : "capture")}>{text.log}</button>
        <button type="button" onClick={() => setScreen("map")}>{text.map}</button>
        <button type="button" onClick={() => setScreen("report")}>{text.export}</button>
      </nav>
    </div>
  );
}

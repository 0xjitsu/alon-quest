"use client";

import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { initialQuest, reduceQuest } from "../lib/quest-state";
import { CoastArt, CoastMap, SeaScene } from "./CoastArt";
import { EvidenceStage } from "./EvidenceStage";
import { categoryLabel, confidenceLabel, copy, lifeLabel, localized, type Lang } from "../lib/i18n";
import { idbDelete, idbGet, idbSet } from "../lib/idb";
import { knowledgePack } from "../lib/knowledge";
import { assertClientVideo, preparePhoto } from "../lib/prepare-media";
import { fromBriefExtraction } from "../lib/brief-map";
import type { Extraction, Observation, Synthesis } from "../lib/schema";

type Screen = "home" | "safety" | "capture" | "evidence" | "quest" | "live" | "map" | "restore" | "report" | "compare";
type Card = Observation & { status: "pending" | "confirmed" | "removed" };

type SavedLog = {
  municipality: string;
  cards: Card[];
  synthesis: Synthesis | null;
  restorationId: string | null;
  sample: boolean;
};

type QueuedFile = { name: string; type: string; blob: Blob };
type Queued = {
  language: Lang;
  note: string;
  municipality: string;
  sample: boolean;
  files: QueuedFile[];
};

const MUNICIPALITIES = ["", "Romblon", "Magdiwang", "San Fernando", "Cajidiocan", "other"];

export function QuestApp() {
  const [lang, setLang] = useState<Lang>("en");
  const [screen, setScreen] = useState<Screen>("home");
  const [sample, setSample] = useState(false);
  const [municipality, setMunicipality] = useState("");
  const [note, setNote] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [preview, setPreview] = useState(false);
  const [model, setModel] = useState<string | null>(null);
  const [extraction, setExtraction] = useState<Extraction | null>(null);
  const [cards, setCards] = useState<Card[]>([]);
  const [previousCards, setPreviousCards] = useState<Card[]>([]);
  const [questPick, setQuestPick] = useState<number | null>(null);
  const [synthesis, setSynthesis] = useState<Synthesis | null>(null);
  const [restorationId, setRestorationId] = useState<string | null>(null);
  const [liveCaption, setLiveCaption] = useState("");
  const [liveFallback, setLiveFallback] = useState("");
  const [proposed, setProposed] = useState<Card | null>(null);
  const [shareMsg, setShareMsg] = useState("");
  const [recording, setRecording] = useState<"audio" | "video" | null>(null);
  const [liveActive, setLiveActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const liveStop = useRef<(() => Promise<void>) | null>(null);
  const text = copy[lang];
  const [modelState, dispatch] = useReducer(reduceQuest, false, initialQuest);

  useEffect(() => {
    document.documentElement.lang = lang === "fil" ? "fil" : "en";
  }, [lang]);

  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    idbGet<SavedLog>("current").then((saved) => {
      if (!saved) return;
      setMunicipality(saved.municipality);
      setCards(saved.cards);
      setSynthesis(saved.synthesis);
      setRestorationId(saved.restorationId);
      setSample(Boolean(saved.sample));
    }).catch(() => undefined);
    fetch("/api/health").then((res) => res.json()).then((data) => {
      setPreview(!data.geminiConfigured);
      dispatch({ type: "preview", preview: !data.geminiConfigured });
    }).catch(() => undefined);
    const retry = () => { void flushQueue(); };
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, []);

  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file));
    setPreviewUrls(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [files]);

  const confirmed = useMemo(() => cards.filter((card) => card.status === "confirmed"), [cards]);

  async function persist(next: Partial<SavedLog> = {}) {
    await idbSet("current", {
      municipality,
      cards,
      synthesis,
      restorationId,
      sample,
      ...next,
    }).catch(() => undefined);
  }

  function begin(isSample: boolean) {
    setSample(isSample);
    setError("");
    setNotice("");
    if (!isSample && confirmed.length) setPreviousCards(confirmed);
    setScreen("safety");
  }

  async function loadSample() {
    setNote(lang === "fil" ? "Sample: damong-dagat at pawikan sa pampang." : "Sample expedition with seagrass and a turtle on the shore.");
    setMunicipality("Romblon");
  }

  async function addFiles(next: File[], kind: "image" | "video" | "audio") {
    setError("");
    try {
      const prepared = await Promise.all(next.map(async (file) => {
        if (kind === "video") await assertClientVideo(file);
        return kind === "image" ? preparePhoto(file) : file;
      }));
      setFiles((current) => {
        const kept = current.filter((file) => !file.type.startsWith(`${kind}/`));
        const first = prepared[0];
        return kind === "image" ? [...prepared.slice(0, 3), ...kept] : first ? [...kept, first] : kept;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : text.needMedia);
    }
  }

  async function queueCurrent() {
    const queued: Queued = {
      language: lang,
      note,
      municipality,
      sample,
      files: files.map((file) => ({ name: file.name, type: file.type, blob: file })),
    };
    await idbSet("queued", queued);
    setNotice(navigator.onLine ? text.queued : text.offline);
  }

  async function flushQueue() {
    const queued = await idbGet<Queued>("queued");
    if (!queued || !navigator.onLine) return;
    const restored = queued.files.map((file) => new File([file.blob], file.name, { type: file.type }));
    setFiles(restored);
    setNote(queued.note);
    setMunicipality(queued.municipality);
    setSample(queued.sample);
    setLang(queued.language);
    await analyze(restored, queued);
  }

  async function analyze(outgoing = files, queued?: Queued) {
    setBusy(true);
    setError("");
    try {
      const useSample = queued?.sample ?? sample;
      let media = outgoing;
      if (media.length === 0 && !useSample) throw new Error(text.needMedia);
      performance.mark("alon-analyze-start");
      const response = useSample && media.length === 0
        ? await fetch("/api/analyze", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              sample: true,
              language: queued?.language ?? lang,
              note: queued?.note ?? note,
              municipality: queued?.municipality ?? municipality,
            }),
          })
        : await fetch("/api/analyze", {
            method: "POST",
            body: (() => {
              const form = new FormData();
              media.forEach((file) => form.append("media", file));
              form.set("language", queued?.language ?? lang);
              form.set("note", queued?.note ?? note);
              form.set("municipality", queued?.municipality ?? municipality);
              form.set("sample", useSample ? "1" : "0");
              return form;
            })(),
          });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Analysis failed");
      performance.mark("alon-analyze-end");
      performance.measure("alon-analyze", "alon-analyze-start", "alon-analyze-end");
      await idbDelete("queued").catch(() => undefined);
      setPreview(Boolean(data.preview));
      setModel(data.model ?? null);
      const extraction = fromBriefExtraction(data.extraction, Math.max(media.length, 1), media.map(() => null));
      setExtraction(extraction);
      const nextCards = extraction.observations.map((obs) => ({ ...obs, status: "pending" as const }));
      setCards(nextCards);
      setQuestPick(null);
      setNotice("");
      const compare = previousCards.length > 0 && !(queued?.sample ?? sample);
      setScreen(compare ? "compare" : "evidence");
      dispatch({
        type: "analyze-ready",
        extraction,
        preview: Boolean(data.preview),
        model: data.model ?? null,
        cards: nextCards,
        compare,
      });
      await persist({ cards: nextCards, sample: queued?.sample ?? sample });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Analysis failed";
      if (!navigator.onLine || /fetch|network|offline/i.test(message)) {
        await queueCurrent();
        setError(text.offline);
      } else {
        setError(message);
      }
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
    if (sample) {
      setShareMsg(text.sampleShare);
      return;
    }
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
    setProposed(null);
    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: true });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setLiveActive(true);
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
        if (videoRef.current) videoRef.current.srcObject = null;
        setLiveActive(false);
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
      const active = stream;
      const timer = window.setTimeout(() => { void stopLive(); }, 180000);
      liveStop.current = async () => {
        window.clearTimeout(timer);
        try { await session.complete(); } finally { active.getTracks().forEach((track) => track.stop()); }
      };
      void (async () => {
        const parts = new Map<string, string[]>();
        for await (const event of session.receive()) {
          if (event.event_type === "output.transcript.start" && event.transcript_id) parts.set(event.transcript_id, []);
          if (event.event_type === "output.transcript.delta" && event.transcript_id && event.text && event.transcription_type !== "interim") {
            parts.get(event.transcript_id)?.push(event.text);
            setLiveCaption([...parts.values()].map((item) => item.join("")).join(" "));
          }
          if (event.event_type === "function_call" && "name" in event && event.name === "propose_evidence_card") {
            const args = ("arguments" in event ? event.arguments : {}) as { label?: string; description?: string; category?: string };
            setProposed({
              id: `live-${Date.now()}`,
              category: "other",
              label: args.label || "Proposed clue",
              description: args.description || "",
              confidence: "low",
              lifeState: "unknown",
              seen: args.description || "",
              said: "",
              inferred: "",
              labelFil: "",
              descriptionFil: "",
              seenFil: "",
              saidFil: "",
              inferredFil: "",
              evidence: [],
              status: "pending",
            });
          }
        }
      })();
    } catch {
      stream?.getTracks().forEach((track) => track.stop());
      setLiveActive(false);
      setLiveFallback(text.liveFallback);
    }
  }

  async function stopLive() {
    await liveStop.current?.();
    liveStop.current = null;
    const media = videoRef.current?.srcObject;
    if (media instanceof MediaStream) media.getTracks().forEach((track) => track.stop());
    if (videoRef.current) videoRef.current.srcObject = null;
    setLiveActive(false);
  }

  async function record(kind: "audio" | "video") {
    const stream = await navigator.mediaDevices.getUserMedia(kind === "video" ? { video: { facingMode: "environment" }, audio: true } : { audio: true });
    const chunks: Blob[] = [];
    const recorder = new MediaRecorder(stream);
    recorderRef.current = recorder;
    recorder.ondataavailable = (event) => chunks.push(event.data);
    recorder.onstop = () => {
      const type = recorder.mimeType || (kind === "video" ? "video/webm" : "audio/webm");
      const blob = new Blob(chunks, { type });
      const file = new File([blob], kind === "video" ? "clip.webm" : "voice.webm", { type });
      void addFiles([file], kind);
      stream.getTracks().forEach((track) => track.stop());
      setRecording(null);
    };
    recorder.start();
    setRecording(kind);
    window.setTimeout(() => { if (recorder.state === "recording") recorder.stop(); }, kind === "video" ? 30000 : 20000);
  }

  function stopRecord() {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }

  function mediaFor(index: number) {
    if (sample && files.length === 0) {
      return { url: "/samples/sample-expedition.mp4", kind: "video" as const };
    }
    const file = files[index] ?? files[0];
    const url = previewUrls[index] ?? previewUrls[0];
    if (!file || !url) return null;
    const kind = file.type.startsWith("video/") ? "video" : file.type.startsWith("audio/") ? "audio" : "image";
    return { url, kind } as const;
  }

  const place = municipality === "other" ? text.otherPlace : municipality || text.placeUnknown;

  return (
    <div className="app">
      <a className="skip" href="#quest-main">{text.skip}</a>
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
      {notice ? <div className="banner" role="status">{notice}</div> : null}

      <main id="quest-main">
        {screen === "home" ? (
          <section className="hero">
            <CoastArt />
            <div>
              <p>{text.pitch}</p>
              <p className="muted">{text.privacy}</p>
              <div className="actions">
                <button className="primary" type="button" onClick={() => begin(false)}>{text.start}</button>
                <button className="ghost" type="button" onClick={() => begin(true)}>{text.sample}</button>
              </div>
              <p>{text.sampleNote}</p>
              <button className="ghost" type="button" onClick={() => void flushQueue()}>{text.retry}</button>
            </div>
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
            {sample ? <p className="chip">{text.sampleChip}</p> : null}
            <label htmlFor="municipality">{text.municipality}</label>
            <select id="municipality" value={municipality} onChange={(event) => setMunicipality(event.target.value)}>
              {MUNICIPALITIES.map((item) => (
                <option key={item || "none"} value={item}>{item === "other" ? text.otherPlace : item || "—"}</option>
              ))}
            </select>
            <label className="file-btn">{text.photos}
              <input type="file" accept="image/*" capture="environment" multiple onChange={(event) => void addFiles(Array.from(event.target.files ?? []), "image")} />
            </label>
            <label className="file-btn">{text.video}
              <input type="file" accept="video/*" capture="environment" onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void addFiles([file], "video");
              }} />
            </label>
            <button className="ghost" type="button" onClick={() => recording === "video" ? stopRecord() : void record("video")}>
              {recording === "video" ? text.stopRecord : text.recordVideo}
            </button>
            <label className="file-btn">{text.voice}
              <input type="file" accept="audio/*" onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void addFiles([file], "audio");
              }} />
            </label>
            <button className="ghost" type="button" onClick={() => recording === "audio" ? stopRecord() : void record("audio")}>
              {recording === "audio" ? text.stopRecord : text.recordVoice}
            </button>
            <label htmlFor="note">{text.note}</label>
            <textarea id="note" rows={3} value={note} onChange={(event) => setNote(event.target.value)} />
            <div className="evidence">
              {previewUrls.map((url, index) => {
                const media = mediaFor(index);
                if (!media) return null;
                return <EvidenceStage key={url} url={url} kind={media.kind} label={text.sampleChip} />;
              })}
            </div>
            {!sample && files.length === 0 ? <p className="muted">{text.needMedia}</p> : null}
            <button className="primary" type="button" disabled={busy || (!sample && files.length === 0)} onClick={() => void analyze()}>
              {busy ? "…" : text.analyze}
            </button>
          </section>
        ) : null}

        {screen === "compare" ? (
          <section className="panel">
            <h2>{text.compare}</h2>
            <div className="split">
              <div>
                <h3>{text.earlier}</h3>
                <ul>{previousCards.map((card) => <li key={card.id}>{localized(lang, card.label, card.labelFil)}</li>)}</ul>
              </div>
              <div>
                <h3>{text.later}</h3>
                <ul>{cards.map((card) => <li key={card.id}>{localized(lang, card.label, card.labelFil)}</li>)}</ul>
              </div>
            </div>
            <button className="primary" type="button" onClick={() => setScreen("evidence")}>{text.quest}</button>
          </section>
        ) : null}

        {screen === "evidence" ? (
          <section>
            {(lang === "fil" && extraction?.safetyFlagsFil?.length ? extraction.safetyFlagsFil : extraction?.safetyFlags)?.map((flag) => (
              <p className="banner" key={flag}>{flag}</p>
            ))}
            {extraction?.transcript ? <p className="panel">{extraction.transcript}</p> : null}
            {cards.filter((card) => card.status !== "removed").map((card) => {
              const media = mediaFor(card.evidence[0]?.mediaIndex ?? 0);
              return (
                <article className="card" key={card.id}>
                  <div className="chips">
                    <span className="chip">{categoryLabel[lang][card.category]}</span>
                    <span className="chip">{confidenceLabel[lang][card.confidence]}</span>
                    <span className="chip">{lifeLabel[lang][card.lifeState]}</span>
                    {card.status === "confirmed" ? <span className="chip">{text.confirmed}</span> : null}
                    {preview ? <span className="chip">{text.previewCard}</span> : null}
                  </div>
                  <h2>{localized(lang, card.label, card.labelFil)}</h2>
                  {media ? <EvidenceStage url={media.url} kind={media.kind} evidence={card.evidence[0]} label={localized(lang, card.label, card.labelFil)} /> : null}
                  <p>{localized(lang, card.description, card.descriptionFil)}</p>
                  <p><strong>{text.seen}:</strong> {localized(lang, card.seen || "", card.seenFil)}</p>
                  <p><strong>{text.said}:</strong> {localized(lang, card.said || "", card.saidFil) || "—"}</p>
                  <p><strong>{text.inferred}:</strong> {localized(lang, card.inferred || "", card.inferredFil)}</p>
                  {card.evidence[0]?.startSec != null ? <p>{text.jump} {card.evidence[0].startSec}s</p> : null}
                  <label>
                    {text.correctLabel}
                    <input value={lang === "fil" ? (card.labelFil || card.label) : card.label} onChange={(event) => setCards((current) => current.map((item) => item.id === card.id ? { ...item, label: lang === "fil" ? item.label : event.target.value, labelFil: lang === "fil" ? event.target.value : item.labelFil } : item))} />
                  </label>
                  <div className="row">
                    <button className="primary" type="button" onClick={() => {
                      const next = cards.map((item) => item.id === card.id ? { ...item, status: "confirmed" as const } : item);
                      setCards(next);
                      void persist({ cards: next });
                    }}>{text.confirm}</button>
                    <button className="ghost" type="button" onClick={() => {
                      const next = cards.map((item) => item.id === card.id ? { ...item, status: "removed" as const } : item);
                      setCards(next);
                      void persist({ cards: next });
                    }}>{text.remove}</button>
                  </div>
                </article>
              );
            })}
            <button className="primary" type="button" onClick={() => setScreen("quest")}>{text.quest}</button>
          </section>
        ) : null}

        {screen === "quest" && extraction ? (
          <section className="panel">
            <h2>{text.quest}</h2>
            <p>{localized(lang, extraction.quest.question, extraction.quest.questionFil)}</p>
            <div className="actions">
              {(extraction.quest.choices ?? []).map((choice, index) => (
                <button key={choice} className={questPick === index ? "primary" : "ghost"} type="button" onClick={() => setQuestPick(index)}>
                  {localized(lang, choice, extraction.quest.choicesFil?.[index])}
                </button>
              ))}
            </div>
            {questPick != null ? (
              <p role="status">
                {questPick === extraction.quest.answerIndex ? text.correct : text.incorrect}{" "}
                {localized(lang, extraction.quest.explanation, extraction.quest.explanationFil)}
              </p>
            ) : null}
            <button className="ghost" type="button" onClick={() => setScreen("live")}>{text.live}</button>
            <button className="primary" type="button" disabled={confirmed.length === 0 || busy} onClick={() => void connectClues()}>{text.map}</button>
          </section>
        ) : null}

        {screen === "live" ? (
          <section className="panel">
            <h2>{text.live}</h2>
            <video ref={videoRef} className="preview-media" playsInline muted hidden={!liveActive} />
            <p aria-live="polite">{liveCaption || text.captions}</p>
            {liveFallback ? <p className="banner">{liveFallback}</p> : null}
            {proposed ? (
              <article className="card">
                <p>{text.proposed}</p>
                <h3>{proposed.label}</h3>
                <p>{proposed.description}</p>
                <button className="primary" type="button" onClick={() => {
                  setCards((current) => [...current, proposed]);
                  setProposed(null);
                }}>{text.addProposed}</button>
              </article>
            ) : null}
            <div className="row">
              <button className="primary" type="button" onClick={() => void startLive()}>{text.liveStart}</button>
              <button className="ghost" type="button" onClick={() => void stopLive()}>{text.stop}</button>
            </div>
            {liveFallback ? <button className="ghost" type="button" onClick={() => setScreen("capture")}>{text.fallbackCapture}</button> : null}
            <button className="ghost" type="button" onClick={() => setScreen("quest")}>{text.quest}</button>
          </section>
        ) : null}

        {screen === "map" ? (
          <section>
            <div className="split">
              <CoastMap />
              <div className="panel">
                <h2>{text.map}</h2>
                <ol>{confirmed.map((card) => <li key={card.id}>{localized(lang, card.label, card.labelFil)} · {place}</li>)}</ol>
                {knowledgePack.syntheticObservations.map((item) => (
                  <p className="chip" key={item.id}>{text.synthetic}: {lang === "fil" ? item.labelFil : item.label}</p>
                ))}
              </div>
            </div>
            {synthesis?.hypotheses.map((hypothesis) => (
              <article className="card" key={hypothesis.title}>
                <h3>{localized(lang, hypothesis.title, hypothesis.titleFil)}</h3>
                <p>{localized(lang, hypothesis.summary, hypothesis.summaryFil)}</p>
                <p><strong>{text.support}:</strong> {(lang === "fil" && hypothesis.supportingFil?.length ? hypothesis.supportingFil : hypothesis.supporting).join(" ")}</p>
                <p><strong>{text.against}:</strong> {(lang === "fil" && hypothesis.contradictingFil?.length ? hypothesis.contradictingFil : hypothesis.contradicting).join(" ") || "—"}</p>
                <p>
                  {hypothesis.sourceIds.map((id) => {
                    const source = knowledgePack.sources.find((item) => item.id === id);
                    return source ? <a key={id} href={source.url} target="_blank" rel="noreferrer">{source.publisher}: {source.title}</a> : null;
                  })}
                </p>
                {preview ? <p className="chip">{text.previewCard}</p> : null}
              </article>
            ))}
            {synthesis ? <p className="panel">{localized(lang, synthesis.nextObservation, synthesis.nextObservationFil)}</p> : null}
            <button className="primary" type="button" onClick={() => setScreen("restore")}>{text.restore}</button>
          </section>
        ) : null}

        {screen === "restore" ? (
          <section>
            <SeaScene restored={Boolean(restorationId)} />
            <div className="panel">
              <h2>{text.restore}</h2>
              <p>{text.drag}</p>
              <div
                className="dropzone"
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  const id = event.dataTransfer.getData("text/plain");
                  setRestorationId(id);
                  void persist({ restorationId: id });
                }}
              >
                {text.dropHere}
              </div>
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
              {restorationId ? <p>{knowledgePack.restoration.find((item) => item.id === restorationId)?.[lang === "fil" ? "whyFil" : "why"]}</p> : null}
            </div>
            <button className="primary" type="button" onClick={() => setScreen("report")}>{text.export}</button>
          </section>
        ) : null}

        {screen === "report" ? (
          <section className="panel">
            <h2>{text.export}</h2>
            <p>{text.privacy}</p>
            {model ? <details><summary>{text.details}</summary><p>{model}</p></details> : null}
            <div className="actions">
              <button className="primary" type="button" onClick={exportCsv}>CSV</button>
              <button className="ghost" type="button" onClick={exportJson}>JSON</button>
              <button className="ghost" type="button" onClick={() => window.print()}>{text.print}</button>
              <button className="ghost" type="button" onClick={() => void share()}>{text.share}</button>
              <button className="ghost" type="button" onClick={() => void unshare()}>{text.unshare}</button>
              <button className="ghost" type="button" onClick={() => {
                setPreviousCards(confirmed);
                setSample(false);
                setFiles([]);
                setScreen("safety");
              }}>{text.revisit}</button>
            </div>
            {sample ? <p>{text.sampleShare}</p> : null}
            {shareMsg ? <p>{shareMsg}</p> : null}
            {confirmed.map((card) => (
              <article className="card" key={card.id}>
                <h3>{localized(lang, card.label, card.labelFil)}</h3>
                <p>{localized(lang, card.description, card.descriptionFil)}</p>
              </article>
            ))}
          </section>
        ) : null}
      </main>

      <nav className="nav no-print" aria-label="Quest">
        <button type="button" aria-current={screen === "home" ? "page" : undefined} onClick={() => setScreen("home")}>{text.home}</button>
        <button type="button" onClick={() => setScreen(cards.length ? "evidence" : "capture")}>{text.log}</button>
        <button type="button" onClick={() => setScreen("map")}>{text.map}</button>
        <button type="button" onClick={() => setScreen("report")}>{text.export}</button>
      </nav>
    </div>
  );
}

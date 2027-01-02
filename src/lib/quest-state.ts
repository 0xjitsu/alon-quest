import type { Extraction, Observation, Synthesis } from "./schema";

export type Lang = "en" | "fil";
export type MediaKind = "image" | "video" | "audio";

export type MediaItem = {
  id: string;
  kind: MediaKind;
  name: string;
  type: string;
  blob: Blob;
  url: string;
};

export type Card = Observation & { status: "pending" | "confirmed" | "removed" };

export type CaptureState =
  | { status: "idle" }
  | { status: "safety"; sample: boolean }
  | { status: "editing"; sample: boolean; media: MediaItem[]; note: string; municipality: string }
  | { status: "recording"; kind: "audio" | "video"; draft: Extract<CaptureState, { status: "editing" }> }
  | { status: "invalid"; reason: string; draft: Extract<CaptureState, { status: "editing" }> };

export type QueueState =
  | { status: "empty" }
  | { status: "queued"; sample: boolean; note: string; municipality: string; language: Lang; media: MediaItem[] }
  | { status: "flushing"; sample: boolean; note: string; municipality: string; language: Lang; media: MediaItem[] }
  | { status: "failed"; reason: string; sample: boolean; note: string; municipality: string; language: Lang; media: MediaItem[] };

export type AnalysisState =
  | { status: "idle" }
  | { status: "preparing"; sample: boolean }
  | { status: "uploading"; sample: boolean }
  | { status: "ready"; extraction: Extraction; preview: boolean; model: string | null }
  | { status: "failed"; message: string };

export type QuestProgress =
  | { status: "locked" }
  | { status: "open" }
  | { status: "answered"; pick: number; correct: boolean }
  | { status: "complete" };

export type LiveState =
  | { status: "idle" }
  | { status: "starting" }
  | { status: "live"; caption: string }
  | { status: "fallback"; reason: string };

export type Screen =
  | "home"
  | "safety"
  | "capture"
  | "evidence"
  | "quest"
  | "live"
  | "map"
  | "restore"
  | "report"
  | "compare";

export type QuestModel = {
  lang: Lang;
  screen: Screen;
  capture: CaptureState;
  queue: QueueState;
  analysis: AnalysisState;
  quest: QuestProgress;
  live: LiveState;
  cards: Card[];
  previousCards: Card[];
  synthesis: Synthesis | null;
  restorationId: string | null;
  preview: boolean;
  notice: string;
  shareMsg: string;
};

export const initialQuest = (preview: boolean): QuestModel => ({
  lang: "en",
  screen: "home",
  capture: { status: "idle" },
  queue: { status: "empty" },
  analysis: { status: "idle" },
  quest: { status: "locked" },
  live: { status: "idle" },
  cards: [],
  previousCards: [],
  synthesis: null,
  restorationId: null,
  preview,
  notice: "",
  shareMsg: "",
});

export function assertNever(value: never): never {
  throw new Error(`Unhandled state: ${JSON.stringify(value)}`);
}

export function captureSample(state: CaptureState): boolean {
  switch (state.status) {
    case "idle":
      return false;
    case "safety":
      return state.sample;
    case "editing":
      return state.sample;
    case "recording":
    case "invalid":
      return state.draft.sample;
    default:
      return assertNever(state);
  }
}

export function editingDraft(state: CaptureState): Extract<CaptureState, { status: "editing" }> | null {
  switch (state.status) {
    case "editing":
      return state;
    case "recording":
    case "invalid":
      return state.draft;
    case "idle":
    case "safety":
      return null;
    default:
      return assertNever(state);
  }
}

export type QuestEvent =
  | { type: "lang"; lang: Lang }
  | { type: "preview"; preview: boolean }
  | { type: "begin"; sample: boolean; previousCards: Card[] }
  | { type: "accept-safety"; media: MediaItem[]; note: string; municipality: string }
  | { type: "edit"; note?: string; municipality?: string; media?: MediaItem[] }
  | { type: "record-start"; kind: "audio" | "video" }
  | { type: "record-stop"; media: MediaItem[] }
  | { type: "invalid"; reason: string }
  | { type: "analyze-start" }
  | { type: "analyze-upload" }
  | { type: "analyze-ready"; extraction: Extraction; preview: boolean; model: string | null; cards: Card[]; compare: boolean }
  | { type: "analyze-fail"; message: string }
  | { type: "queue"; payload: Extract<QueueState, { status: "queued" }> }
  | { type: "queue-flush" }
  | { type: "queue-clear" }
  | { type: "queue-fail"; reason: string }
  | { type: "screen"; screen: Screen }
  | { type: "cards"; cards: Card[] }
  | { type: "quest-answer"; pick: number; correct: boolean }
  | { type: "quest-complete" }
  | { type: "synthesis"; synthesis: Synthesis; preview: boolean }
  | { type: "restore"; restorationId: string }
  | { type: "live"; live: LiveState }
  | { type: "notice"; notice: string }
  | { type: "share"; shareMsg: string }
  | { type: "revisit" };

export function reduceQuest(state: QuestModel, event: QuestEvent): QuestModel {
  switch (event.type) {
    case "lang":
      return { ...state, lang: event.lang };
    case "preview":
      return { ...state, preview: event.preview };
    case "begin":
      return {
        ...state,
        screen: "safety",
        capture: { status: "safety", sample: event.sample },
        previousCards: event.previousCards,
        notice: "",
        analysis: { status: "idle" },
        quest: { status: "locked" },
      };
    case "accept-safety": {
      if (state.capture.status !== "safety") return state;
      return {
        ...state,
        screen: "capture",
        capture: {
          status: "editing",
          sample: state.capture.sample,
          media: event.media,
          note: event.note,
          municipality: event.municipality,
        },
      };
    }
    case "edit": {
      const draft = editingDraft(state.capture);
      if (!draft) return state;
      return {
        ...state,
        capture: {
          status: "editing",
          sample: draft.sample,
          media: event.media ?? draft.media,
          note: event.note ?? draft.note,
          municipality: event.municipality ?? draft.municipality,
        },
      };
    }
    case "record-start": {
      const draft = editingDraft(state.capture);
      if (!draft) return state;
      return { ...state, capture: { status: "recording", kind: event.kind, draft } };
    }
    case "record-stop": {
      if (state.capture.status !== "recording") return state;
      return { ...state, capture: { ...state.capture.draft, media: event.media } };
    }
    case "invalid": {
      const draft = editingDraft(state.capture);
      if (!draft) return state;
      return { ...state, capture: { status: "invalid", reason: event.reason, draft } };
    }
    case "analyze-start":
      return { ...state, analysis: { status: "preparing", sample: captureSample(state.capture) } };
    case "analyze-upload":
      return { ...state, analysis: { status: "uploading", sample: captureSample(state.capture) } };
    case "analyze-ready":
      return {
        ...state,
        analysis: { status: "ready", extraction: event.extraction, preview: event.preview, model: event.model },
        cards: event.cards,
        preview: event.preview,
        quest: { status: "open" },
        screen: event.compare ? "compare" : "evidence",
        queue: { status: "empty" },
        notice: "",
      };
    case "analyze-fail":
      return { ...state, analysis: { status: "failed", message: event.message } };
    case "queue":
      return { ...state, queue: event.payload, notice: event.payload.status === "queued" ? state.notice : state.notice };
    case "queue-flush":
      if (state.queue.status !== "queued" && state.queue.status !== "failed") return state;
      return { ...state, queue: { ...state.queue, status: "flushing" } };
    case "queue-clear":
      return { ...state, queue: { status: "empty" } };
    case "queue-fail":
      if (state.queue.status !== "flushing" && state.queue.status !== "queued") return state;
      return { ...state, queue: { ...state.queue, status: "failed", reason: event.reason } };
    case "screen":
      return { ...state, screen: event.screen };
    case "cards":
      return { ...state, cards: event.cards };
    case "quest-answer":
      if (state.quest.status !== "open" && state.quest.status !== "answered") return state;
      return { ...state, quest: { status: "answered", pick: event.pick, correct: event.correct } };
    case "quest-complete":
      return { ...state, quest: { status: "complete" } };
    case "synthesis":
      return { ...state, synthesis: event.synthesis, preview: event.preview, screen: "map", quest: { status: "complete" } };
    case "restore":
      return { ...state, restorationId: event.restorationId };
    case "live":
      return { ...state, live: event.live };
    case "notice":
      return { ...state, notice: event.notice };
    case "share":
      return { ...state, shareMsg: event.shareMsg };
    case "revisit":
      return {
        ...state,
        previousCards: state.cards.filter((card) => card.status === "confirmed"),
        capture: { status: "safety", sample: false },
        screen: "safety",
        analysis: { status: "idle" },
      };
    default:
      return assertNever(event);
  }
}

export function geminiApiKey(): string {
  return process.env.GEMINI_API_KEY?.trim() ?? "";
}

export function geminiConfigured(): boolean {
  return geminiApiKey() !== "";
}

export function models() {
  return {
    primary: process.env.GEMINI_MODEL?.trim() || "gemini-helium",
    live: process.env.GEMINI_LIVE_MODEL?.trim() || "gemini-live-1",
    fallback: process.env.GEMINI_FALLBACK_MODEL?.trim() || "gemini-3.5-flash-lite",
  };
}

function intEnv(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
}

export function limits() {
  return {
    analyzePerSession: intEnv("ALON_ANALYZE_PER_SESSION", 10),
    livePerSession: intEnv("ALON_LIVE_PER_SESSION", 2),
    analyzeGlobal: intEnv("ALON_ANALYZE_GLOBAL", 400),
    liveGlobal: intEnv("ALON_LIVE_GLOBAL", 80),
  };
}

export const UPLOAD = {
  maxPhotos: 3,
  maxPhotoBytes: 8 * 1024 * 1024,
  maxVideoBytes: 20 * 1024 * 1024,
  maxAudioBytes: 8 * 1024 * 1024,
  maxVideoSeconds: 30,
  inlineLimitBytes: 18 * 1024 * 1024,
  photoTypes: new Set(["image/jpeg", "image/png", "image/webp"]),
  videoTypes: new Set(["video/mp4", "video/webm", "video/quicktime"]),
  audioTypes: new Set(["audio/mpeg", "audio/mp3", "audio/wav", "audio/webm", "audio/mp4", "audio/ogg", "audio/aac", "audio/m4a"]),
};

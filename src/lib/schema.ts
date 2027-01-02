import { z } from "zod";

export const categories = [
  "marine animal",
  "seagrass",
  "coral",
  "mangrove",
  "water",
  "litter",
  "fishing gear",
  "other",
] as const;

export const evidenceRefSchema = z.object({
  mediaIndex: z.number().int().min(0).max(8),
  box: z
    .object({
      x: z.number(),
      y: z.number(),
      w: z.number(),
      h: z.number(),
    })
    .nullable()
    .optional(),
  startSec: z.number().nullable().optional(),
  endSec: z.number().nullable().optional(),
});

export const observationSchema = z.object({
  id: z.string().min(1).max(40),
  category: z.enum(categories),
  label: z.string().min(1).max(120),
  description: z.string().min(1).max(600),
  count: z.number().int().min(0).max(10000).nullable().optional(),
  confidence: z.enum(["low", "medium", "high"]),
  lifeState: z.enum(["alive", "dead", "unknown", "not applicable"]),
  seen: z.string().max(400).optional().default(""),
  said: z.string().max(400).optional().default(""),
  inferred: z.string().max(400).optional().default(""),
  labelFil: z.string().max(120).optional().default(""),
  descriptionFil: z.string().max(600).optional().default(""),
  seenFil: z.string().max(400).optional().default(""),
  saidFil: z.string().max(400).optional().default(""),
  inferredFil: z.string().max(400).optional().default(""),
  evidence: z.array(evidenceRefSchema).max(6),
});

export const questSchema = z.object({
  kind: z.enum(["tap", "choose", "capture"]),
  question: z.string().min(1).max(280),
  questionFil: z.string().max(280).optional().default(""),
  choices: z.array(z.string().min(1).max(160)).max(4).optional().default([]),
  choicesFil: z.array(z.string().min(1).max(160)).max(4).optional().default([]),
  answerIndex: z.number().int().min(0).max(3).nullable().optional(),
  explanation: z.string().min(1).max(400),
  explanationFil: z.string().max(400).optional().default(""),
  evidence: z.array(evidenceRefSchema).max(4).optional().default([]),
});

export const extractionSchema = z.object({
  inputQuality: z.enum(["usable", "partly usable", "unusable"]),
  qualityReason: z.string().max(400),
  retakeSuggestion: z.string().max(280),
  transcript: z.string().max(2000).nullable().optional(),
  detectedLanguage: z.string().max(40).nullable().optional(),
  observations: z.array(observationSchema).max(12),
  unknowns: z.array(z.string().max(240)).max(8),
  safetyFlags: z.array(z.string().max(160)).max(8),
  safetyFlagsFil: z.array(z.string().max(160)).max(8).optional().default([]),
  quest: questSchema,
});

export const hypothesisSchema = z.object({
  title: z.string().min(1).max(120),
  titleFil: z.string().max(120).optional().default(""),
  summary: z.string().min(1).max(500),
  summaryFil: z.string().max(500).optional().default(""),
  supporting: z.array(z.string().max(240)).max(5),
  contradicting: z.array(z.string().max(240)).max(5),
  supportingFil: z.array(z.string().max(240)).max(5).optional().default([]),
  contradictingFil: z.array(z.string().max(240)).max(5).optional().default([]),
  sourceIds: z.array(z.string().max(60)).max(6),
});

export const synthesisSchema = z.object({
  hypotheses: z.array(hypothesisSchema).min(2).max(6),
  nextObservation: z.string().min(1).max(320),
  nextObservationFil: z.string().max(320).optional().default(""),
  restorationIds: z.array(z.string().max(40)).max(4),
  caveats: z.array(z.string().max(240)).max(6),
});

export type EvidenceRef = z.infer<typeof evidenceRefSchema>;
export type Observation = z.infer<typeof observationSchema>;
export type Quest = z.infer<typeof questSchema>;
export type Extraction = z.infer<typeof extractionSchema>;
export type Synthesis = z.infer<typeof synthesisSchema>;

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function sanitizeEvidence(
  ref: EvidenceRef,
  mediaCount: number,
  durationByIndex: Array<number | null>,
): EvidenceRef | null {
  if (ref.mediaIndex < 0 || ref.mediaIndex >= mediaCount) return null;
  const duration = durationByIndex[ref.mediaIndex];
  let start = ref.startSec ?? null;
  let end = ref.endSec ?? null;
  if (start != null) {
    if (!Number.isFinite(start) || start < 0) start = 0;
    if (duration != null) start = Math.min(start, duration);
  }
  if (end != null) {
    if (!Number.isFinite(end) || end < 0) end = start ?? 0;
    if (duration != null) end = Math.min(end, duration);
    if (start != null && end < start) end = start;
  }
  let box = ref.box ?? null;
  if (box) {
    const x = clamp01(box.x);
    const y = clamp01(box.y);
    const w = clamp01(box.w);
    const h = clamp01(box.h);
    box = w > 0 && h > 0 ? { x, y, w: Math.min(w, 1 - x), h: Math.min(h, 1 - y) } : null;
  }
  return { mediaIndex: ref.mediaIndex, box, startSec: start, endSec: end };
}

export function sanitizeExtraction(
  raw: unknown,
  mediaCount: number,
  durationByIndex: Array<number | null>,
): Extraction {
  const parsed = extractionSchema.parse(raw);
  const observations = parsed.observations.map((obs, index) => ({
    ...obs,
    id: obs.id || `obs-${index + 1}`,
    evidence: obs.evidence
      .map((ref) => sanitizeEvidence(ref, mediaCount, durationByIndex))
      .filter((ref): ref is EvidenceRef => ref !== null),
  }));
  const questEvidence = (parsed.quest.evidence ?? [])
    .map((ref) => sanitizeEvidence(ref, mediaCount, durationByIndex))
    .filter((ref): ref is EvidenceRef => ref !== null);
  return {
    ...parsed,
    observations,
    quest: { ...parsed.quest, evidence: questEvidence },
  };
}

export function extractJsonObject(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced?.[1]?.trim() ?? trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("Model output was not JSON");
  return JSON.parse(candidate.slice(start, end + 1));
}

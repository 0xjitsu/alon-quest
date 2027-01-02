import { z } from "zod";

export const briefCategories = [
  "marine animal",
  "seagrass",
  "coral",
  "mangrove",
  "water",
  "litter",
  "fishing gear",
  "other",
] as const;

const boxSchema = z
  .object({
    x: z.number(),
    y: z.number(),
    w: z.number(),
    h: z.number(),
  })
  .nullable()
  .optional();

export const briefEvidenceSchema = z.object({
  media_index: z.number().int().min(0),
  box: boxSchema,
  start_sec: z.number().nullable().optional(),
  end_sec: z.number().nullable().optional(),
});

export const briefObservationSchema = z.object({
  id: z.string().min(1),
  category: z.enum(briefCategories),
  label: z.string().min(1),
  description: z.string().min(1),
  count: z.number().int().nullable().optional(),
  confidence: z.enum(["low", "medium", "high"]),
  life_state: z.enum(["alive", "dead", "unknown", "not applicable"]),
  seen: z.string().optional(),
  said: z.string().optional(),
  inferred: z.string().optional(),
  label_fil: z.string().optional(),
  description_fil: z.string().optional(),
  seen_fil: z.string().optional(),
  said_fil: z.string().optional(),
  inferred_fil: z.string().optional(),
  evidence: z.array(briefEvidenceSchema),
});

export const briefExtractionSchema = z.object({
  input_quality: z.enum(["usable", "partly usable", "unusable"]),
  quality_reason: z.string(),
  retake_suggestion: z.string(),
  transcript: z.string().nullable().optional(),
  detected_language: z.string().nullable().optional(),
  observations: z.array(briefObservationSchema),
  unknowns: z.array(z.string()),
  safety_flags: z.array(z.string()),
  safety_flags_fil: z.array(z.string()).optional(),
  quest: z.object({
    kind: z.enum(["tap", "choose", "capture"]),
    question: z.string().min(1),
    question_fil: z.string().optional(),
    choices: z.array(z.string()).optional(),
    choices_fil: z.array(z.string()).optional(),
    answer_index: z.number().int().nullable().optional(),
    explanation: z.string().min(1),
    explanation_fil: z.string().optional(),
    evidence: z.array(briefEvidenceSchema).optional(),
  }),
});

export type BriefExtraction = z.infer<typeof briefExtractionSchema>;

export const briefExtractionJsonSchema = {
  type: "object",
  properties: {
    input_quality: { type: "string", enum: ["usable", "partly usable", "unusable"] },
    quality_reason: { type: "string" },
    retake_suggestion: { type: "string" },
    transcript: { type: ["string", "null"] },
    detected_language: { type: ["string", "null"] },
    observations: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          category: { type: "string", enum: [...briefCategories] },
          label: { type: "string" },
          description: { type: "string" },
          count: { type: ["integer", "null"] },
          confidence: { type: "string", enum: ["low", "medium", "high"] },
          life_state: { type: "string", enum: ["alive", "dead", "unknown", "not applicable"] },
          seen: { type: "string" },
          said: { type: "string" },
          inferred: { type: "string" },
          label_fil: { type: "string" },
          description_fil: { type: "string" },
          seen_fil: { type: "string" },
          said_fil: { type: "string" },
          inferred_fil: { type: "string" },
          evidence: {
            type: "array",
            items: {
              type: "object",
              properties: {
                media_index: { type: "integer" },
                box: {
                  type: ["object", "null"],
                  properties: { x: { type: "number" }, y: { type: "number" }, w: { type: "number" }, h: { type: "number" } },
                },
                start_sec: { type: ["number", "null"] },
                end_sec: { type: ["number", "null"] },
              },
              required: ["media_index"],
            },
          },
        },
        required: ["id", "category", "label", "description", "confidence", "life_state", "evidence"],
      },
    },
    unknowns: { type: "array", items: { type: "string" } },
    safety_flags: { type: "array", items: { type: "string" } },
    safety_flags_fil: { type: "array", items: { type: "string" } },
    quest: {
      type: "object",
      properties: {
        kind: { type: "string", enum: ["tap", "choose", "capture"] },
        question: { type: "string" },
        question_fil: { type: "string" },
        choices: { type: "array", items: { type: "string" } },
        choices_fil: { type: "array", items: { type: "string" } },
        answer_index: { type: ["integer", "null"] },
        explanation: { type: "string" },
        explanation_fil: { type: "string" },
        evidence: { type: "array", items: { type: "object" } },
      },
      required: ["kind", "question", "explanation"],
    },
  },
  required: [
    "input_quality",
    "quality_reason",
    "retake_suggestion",
    "observations",
    "unknowns",
    "safety_flags",
    "quest",
  ],
} as const;

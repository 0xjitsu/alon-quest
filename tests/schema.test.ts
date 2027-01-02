import { describe, expect, it } from "vitest";
import { extractJsonObject, sanitizeExtraction } from "../src/lib/schema";
import { filterCitations, validateSynthesis } from "../src/lib/citations";
import { mockExtraction, mockSynthesis } from "../src/lib/mock";

const valid = {
  inputQuality: "usable",
  qualityReason: "clear",
  retakeSuggestion: "none",
  transcript: null,
  detectedLanguage: null,
  observations: [
    {
      id: "a",
      category: "seagrass",
      label: "Seagrass",
      description: "Green blades",
      count: 2,
      confidence: "high",
      lifeState: "alive",
      seen: "blades",
      said: "",
      inferred: "meadow",
      evidence: [{ mediaIndex: 0, box: { x: -1, y: 0.2, w: 2, h: 0.2 }, startSec: -4, endSec: 99 }],
    },
  ],
  unknowns: ["species"],
  safetyFlags: [],
  quest: {
    kind: "choose",
    question: "What is visible?",
    choices: ["seagrass", "toxin"],
    answerIndex: 0,
    explanation: "Only the visible plant.",
    evidence: [{ mediaIndex: 4 }],
  },
};

describe("validation", () => {
  it("clamps boxes and timestamps and drops bad media indexes", () => {
    const clean = sanitizeExtraction(valid, 1, [10]);
    expect(clean.observations[0]?.evidence[0]?.box).toEqual({ x: 0, y: 0.2, w: 1, h: 0.2 });
    expect(clean.observations[0]?.evidence[0]?.startSec).toBe(0);
    expect(clean.observations[0]?.evidence[0]?.endSec).toBe(10);
    expect(clean.quest.evidence).toEqual([]);
  });

  it("rejects malformed model output", () => {
    expect(() => extractJsonObject("not json")).toThrow();
    expect(() => sanitizeExtraction({ inputQuality: "nope" }, 1, [null])).toThrow();
  });

  it("parses fenced json", () => {
    const parsed = extractJsonObject("```json\n{\"ok\":true}\n```") as { ok: boolean };
    expect(parsed.ok).toBe(true);
  });
});

describe("citations", () => {
  it("drops unsupported source identifiers", () => {
    expect(filterCitations(["philstar-2026-12-31", "made-up"])).toEqual(["philstar-2026-12-31"]);
    const checked = validateSynthesis(mockSynthesis());
    expect(checked.hypotheses.every((item) => item.sourceIds.every((id) => id !== "made-up"))).toBe(true);
  });
});

describe("preview fixtures", () => {
  it("keeps sample observations editable", () => {
    const extraction = mockExtraction(true);
    expect(extraction.observations.length).toBeGreaterThan(0);
    expect(extraction.quest.choices?.length).toBeGreaterThan(1);
  });
});

import { describe, expect, it } from "vitest";
import { briefExtractionJsonSchema, briefExtractionSchema } from "../src/lib/brief-schema";
import { fromBriefExtraction, toBriefExtraction } from "../src/lib/brief-map";
import { mockExtraction } from "../src/lib/mock";
import { initialQuest, reduceQuest } from "../src/lib/quest-state";

describe("brief schema", () => {
  it("accepts the mock response and round-trips through the UI shape", () => {
    const brief = toBriefExtraction(mockExtraction(true));
    expect(briefExtractionSchema.parse(brief).input_quality).toBe("usable");
    const ui = fromBriefExtraction(brief, 1, [12]);
    expect(ui.observations[0]?.evidence[0]?.mediaIndex).toBe(0);
    expect(ui.quest.questionFil.length).toBeGreaterThan(0);
  });

  it("requires the brief field names on the Gemini JSON schema", () => {
    expect(briefExtractionJsonSchema.required).toEqual([
      "input_quality",
      "quality_reason",
      "retake_suggestion",
      "observations",
      "unknowns",
      "safety_flags",
      "quest",
    ]);
    expect(briefExtractionJsonSchema.properties.observations.items.required).toContain("life_state");
  });

  it("rejects a camelCase mock that skips the brief contract", () => {
    expect(() => briefExtractionSchema.parse(mockExtraction(true))).toThrow();
  });
});

describe("quest state", () => {
  it("moves from safety to evidence through explicit states", () => {
    let state = initialQuest(true);
    state = reduceQuest(state, { type: "begin", sample: true, previousCards: [] });
    expect(state.capture.status).toBe("safety");
    state = reduceQuest(state, { type: "accept-safety", media: [], note: "", municipality: "Romblon" });
    expect(state.capture.status).toBe("editing");
    state = reduceQuest(state, { type: "analyze-start" });
    expect(state.analysis.status).toBe("preparing");
  });
});

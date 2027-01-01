import { knowledgePack, sourceIds } from "./knowledge";
import type { Synthesis } from "./schema";

export function filterCitations(ids: string[]): string[] {
  const allowed = new Set(sourceIds);
  return [...new Set(ids.filter((id) => allowed.has(id)))];
}

export function validateSynthesis(synthesis: Synthesis): Synthesis {
  return {
    ...synthesis,
    hypotheses: synthesis.hypotheses.map((hypothesis) => ({
      ...hypothesis,
      sourceIds: filterCitations(hypothesis.sourceIds),
    })),
  };
}

export function lookupSource(id: string) {
  return knowledgePack.sources.find((source) => source.id === id) ?? null;
}

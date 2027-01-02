import { briefExtractionSchema, type BriefExtraction } from "./brief-schema";
import { sanitizeExtraction, type Extraction } from "./schema";

export function fromBriefExtraction(
  raw: unknown,
  mediaCount: number,
  durationByIndex: Array<number | null>,
): Extraction {
  const brief = briefExtractionSchema.parse(raw);
  return sanitizeExtraction(
    {
      inputQuality: brief.input_quality,
      qualityReason: brief.quality_reason,
      retakeSuggestion: brief.retake_suggestion,
      transcript: brief.transcript ?? null,
      detectedLanguage: brief.detected_language ?? null,
      observations: brief.observations.map((obs) => ({
        id: obs.id,
        category: obs.category,
        label: obs.label,
        description: obs.description,
        count: obs.count ?? null,
        confidence: obs.confidence,
        lifeState: obs.life_state,
        seen: obs.seen ?? "",
        said: obs.said ?? "",
        inferred: obs.inferred ?? "",
        labelFil: obs.label_fil ?? "",
        descriptionFil: obs.description_fil ?? "",
        seenFil: obs.seen_fil ?? "",
        saidFil: obs.said_fil ?? "",
        inferredFil: obs.inferred_fil ?? "",
        evidence: obs.evidence.map((ref) => ({
          mediaIndex: ref.media_index,
          box: ref.box ?? null,
          startSec: ref.start_sec ?? null,
          endSec: ref.end_sec ?? null,
        })),
      })),
      unknowns: brief.unknowns,
      safetyFlags: brief.safety_flags,
      safetyFlagsFil: brief.safety_flags_fil ?? [],
      quest: {
        kind: brief.quest.kind,
        question: brief.quest.question,
        questionFil: brief.quest.question_fil ?? "",
        choices: brief.quest.choices ?? [],
        choicesFil: brief.quest.choices_fil ?? [],
        answerIndex: brief.quest.answer_index ?? null,
        explanation: brief.quest.explanation,
        explanationFil: brief.quest.explanation_fil ?? "",
        evidence: (brief.quest.evidence ?? []).map((ref) => ({
          mediaIndex: ref.media_index,
          box: ref.box ?? null,
          startSec: ref.start_sec ?? null,
          endSec: ref.end_sec ?? null,
        })),
      },
    },
    mediaCount,
    durationByIndex,
  );
}

export function toBriefExtraction(extraction: Extraction): BriefExtraction {
  return briefExtractionSchema.parse({
    input_quality: extraction.inputQuality,
    quality_reason: extraction.qualityReason,
    retake_suggestion: extraction.retakeSuggestion,
    transcript: extraction.transcript ?? null,
    detected_language: extraction.detectedLanguage ?? null,
    observations: extraction.observations.map((obs) => ({
      id: obs.id,
      category: obs.category,
      label: obs.label,
      description: obs.description,
      count: obs.count ?? null,
      confidence: obs.confidence,
      life_state: obs.lifeState,
      seen: obs.seen,
      said: obs.said,
      inferred: obs.inferred,
      label_fil: obs.labelFil,
      description_fil: obs.descriptionFil,
      seen_fil: obs.seenFil,
      said_fil: obs.saidFil,
      inferred_fil: obs.inferredFil,
      evidence: obs.evidence.map((ref) => ({
        media_index: ref.mediaIndex,
        box: ref.box ?? null,
        start_sec: ref.startSec ?? null,
        end_sec: ref.endSec ?? null,
      })),
    })),
    unknowns: extraction.unknowns,
    safety_flags: extraction.safetyFlags,
    safety_flags_fil: extraction.safetyFlagsFil,
    quest: {
      kind: extraction.quest.kind,
      question: extraction.quest.question,
      question_fil: extraction.quest.questionFil,
      choices: extraction.quest.choices,
      choices_fil: extraction.quest.choicesFil,
      answer_index: extraction.quest.answerIndex ?? null,
      explanation: extraction.quest.explanation,
      explanation_fil: extraction.quest.explanationFil,
      evidence: (extraction.quest.evidence ?? []).map((ref) => ({
        media_index: ref.mediaIndex,
        box: ref.box ?? null,
        start_sec: ref.startSec ?? null,
        end_sec: ref.endSec ?? null,
      })),
    },
  });
}

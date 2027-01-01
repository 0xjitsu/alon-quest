import type { Extraction, Synthesis } from "./schema";

export function mockExtraction(sample: boolean): Extraction {
  return {
    inputQuality: "usable",
    qualityReason: sample
      ? "Preview mode: Gemini is not configured, so this sample result is a labeled stand-in."
      : "Preview mode: Gemini is not configured. This stand-in is not a scientific reading of your media.",
    retakeSuggestion: "Add a Gemini API key on the server to analyze the real photo, video, or voice note.",
    transcript: sample
      ? "Nasa dalampasigan ako. May nakita akong damong-dagat sa mababaw na tubig, at may isang pawikan sa buhangin."
      : null,
    detectedLanguage: sample ? "fil" : null,
    observations: [
      {
        id: "preview-seagrass",
        category: "seagrass",
        label: "Seagrass in shallow water",
        description: "Green blades are visible under clear shallow water near the shore.",
        count: null,
        confidence: "medium",
        lifeState: "alive",
        seen: "Green ribbon-like plants under the water.",
        said: sample ? "The speaker mentioned damong-dagat." : "",
        inferred: "This may be a seagrass patch. Species is not confirmed.",
        evidence: [{ mediaIndex: 0, box: { x: 0.18, y: 0.42, w: 0.4, h: 0.28 }, startSec: sample ? 0 : null, endSec: sample ? 5 : null }],
      },
      {
        id: "preview-turtle",
        category: "marine animal",
        label: "Sea turtle on the sand",
        description: "A turtle-shaped animal is visible on wet sand. The preview cannot judge whether it is alive.",
        count: 1,
        confidence: "medium",
        lifeState: "unknown",
        seen: "A shelled animal on the tide line.",
        said: sample ? "The speaker said they did not touch it." : "",
        inferred: "Possible sea turtle. Do not approach or handle it.",
        evidence: [{ mediaIndex: 0, box: { x: 0.55, y: 0.48, w: 0.28, h: 0.22 }, startSec: sample ? 8 : null, endSec: sample ? 11 : null }],
      },
    ],
    unknowns: ["Exact species", "Cause of any stranding", "Whether the water is safe"],
    safetyFlags: ["Possible stranded marine animal. Observe from a distance and contact local authorities."],
    quest: {
      kind: "choose",
      question: "Which clue can a photo actually support?",
      questionFil: "Aling palatandaan ang kayang suportahan ng larawan?",
      choices: [
        "A turtle is visible on the sand",
        "The turtle died from saxitoxin",
        "The water is safe to swim in",
      ],
      answerIndex: 0,
      explanation: "A photo can show what is visible. It cannot detect a toxin or declare the water safe.",
      explanationFil: "Nakikita sa larawan ang anyo. Hindi nito matutukoy ang lason o masabing ligtas ang tubig.",
      evidence: [{ mediaIndex: 0, startSec: sample ? 8 : null, endSec: sample ? 11 : null }],
    },
  };
}

export function mockSynthesis(): Synthesis {
  return {
    hypotheses: [
      {
        title: "Harmful algal bloom or biotoxin exposure",
        titleFil: "Mapaminsalang algal bloom o biotoxin",
        summary: "Saxitoxin was reported in four turtles and treated as a lead, not a proven cause.",
        summaryFil: "May ulat ng saxitoxin sa apat na pawikan. Ito ay lead, hindi pa patunay.",
        supporting: ["Laboratory detection was reported for four specimens."],
        contradicting: ["Most reported turtles were not in that tested set.", "A beach photo cannot detect saxitoxin."],
        sourceIds: ["inquirer-2027-01-01"],
      },
      {
        title: "Fishing interaction, including entanglement or bycatch",
        titleFil: "Pakikipag-ugnayan sa pangingisda",
        summary: "Investigators said they would keep checking bycatch, entanglement, and illegal fishing.",
        summaryFil: "Sinabi ng imbestigador na titingnan pa ang bycatch, pagkakasalya, at ilegal na pangingisda.",
        supporting: ["The December briefing listed fishing-related interactions as a line of inquiry."],
        contradicting: ["A single shore photo rarely shows the earlier fishing event."],
        sourceIds: ["mb-2026-12-13"],
      },
      {
        title: "Other or still unknown causes",
        titleFil: "Iba pa o hindi pa alam na sanhi",
        summary: "Officials said the cause of the Romblon deaths was not yet established.",
        summaryFil: "Hindi pa naitatag ang sanhi ng mga pagkamatay sa Romblon.",
        supporting: ["Later counts still described the cause as undetermined."],
        contradicting: [],
        sourceIds: ["philstar-2026-12-31", "inquirer-2027-01-01"],
      },
    ],
    nextObservation: "Return to the same shore and photograph the seagrass edge and wrack line from the same angle.",
    nextObservationFil: "Bumalik sa parehong pampang at kunan ang gilid ng damong-dagat mula sa parehong anggulo.",
    restorationIds: ["seagrass", "revisit", "litter"],
    caveats: [
      "Preview synthesis is a labeled stand-in until Gemini is configured.",
      "Synthetic training notes are not real reports.",
    ],
  };
}

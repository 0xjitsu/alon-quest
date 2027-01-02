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
        labelFil: "Damong-dagat sa mababaw na tubig",
        description: "Green blades are visible under clear shallow water near the shore.",
        descriptionFil: "May berdeng dahon sa malinaw at mababaw na tubig malapit sa pampang.",
        count: null,
        confidence: "medium",
        lifeState: "alive",
        seen: "Green ribbon-like plants under the water.",
        seenFil: "Berdeng halaman na parang laso sa ilalim ng tubig.",
        said: sample ? "The speaker mentioned damong-dagat." : "",
        saidFil: sample ? "Binanggit ng nagsasalita ang damong-dagat." : "",
        inferred: "This may be a seagrass patch. Species is not confirmed.",
        inferredFil: "Maaaring damong-dagat ito. Hindi pa kumpirmado ang uri.",
        evidence: [{ mediaIndex: 0, box: { x: 0.28, y: 0.52, w: 0.62, h: 0.4 }, startSec: sample ? 0.4 : null, endSec: sample ? 3.6 : null }],
      },
      {
        id: "preview-turtle",
        category: "marine animal",
        label: "Sea turtle on the sand",
        labelFil: "Pawikan sa buhangin",
        description: "A turtle-shaped animal is visible on wet sand. The preview cannot judge whether it is alive.",
        descriptionFil: "May hayop na hugis pawikan sa basang buhangin. Hindi masabi ng preview kung buhay ito.",
        count: 1,
        confidence: "medium",
        lifeState: "unknown",
        seen: "A shelled animal on the tide line.",
        seenFil: "Hayop na may talukab sa linya ng tubig.",
        said: sample ? "The speaker said they did not touch it." : "",
        saidFil: sample ? "Sinabi ng nagsasalita na hindi niya ito hinawakan." : "",
        inferred: "Possible sea turtle. Do not approach or handle it.",
        inferredFil: "Maaaring pawikan. Huwag lapitan o hawakan.",
        evidence: [{ mediaIndex: 0, box: { x: 0.16, y: 0.4, w: 0.66, h: 0.4 }, startSec: sample ? 8.2 : null, endSec: sample ? 11.4 : null }],
      },
    ],
    unknowns: ["Exact species", "Cause of any stranding", "Whether the water is safe"],
    safetyFlags: ["Possible stranded marine animal. Observe from a distance and contact local authorities."],
    safetyFlagsFil: ["Maaaring stranded na hayop-dagat. Manood mula sa malayo at tumawag sa lokal na awtoridad."],
    quest: {
      kind: "choose",
      question: "Which clue can a photo actually support?",
      questionFil: "Aling palatandaan ang kayang suportahan ng larawan?",
      choices: [
        "A turtle is visible on the sand",
        "The turtle died from saxitoxin",
        "The water is safe to swim in",
      ],
      choicesFil: [
        "May nakikitang pawikan sa buhangin",
        "Namatay ang pawikan dahil sa saxitoxin",
        "Ligtas languyan ang tubig",
      ],
      answerIndex: 0,
      explanation: "A photo can show what is visible. It cannot detect a toxin or declare the water safe.",
      explanationFil: "Nakikita sa larawan ang anyo. Hindi nito matutukoy ang lason o masabing ligtas ang tubig.",
      evidence: [{ mediaIndex: 0, startSec: sample ? 8.2 : null, endSec: sample ? 11.4 : null }],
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
        supportingFil: ["May ulat ng laboratory detection sa apat na ispesimen."],
        contradicting: ["Most reported turtles were not in that tested set.", "A beach photo cannot detect saxitoxin."],
        contradictingFil: ["Karamihan sa naiulat na pawikan ay wala sa nasuring apat.", "Hindi matutukoy ng larawan ang saxitoxin."],
        sourceIds: ["inquirer-2027-01-01"],
      },
      {
        title: "Fishing interaction, including entanglement or bycatch",
        titleFil: "Pakikipag-ugnayan sa pangingisda",
        summary: "Investigators said they would keep checking bycatch, entanglement, and illegal fishing.",
        summaryFil: "Sinabi ng imbestigador na titingnan pa ang bycatch, pagkakasalya, at ilegal na pangingisda.",
        supporting: ["The December briefing listed fishing-related interactions as a line of inquiry."],
        supportingFil: ["Kasama sa ulat noong Disyembre ang epekto ng pangingisda."],
        contradicting: ["A single shore photo rarely shows the earlier fishing event."],
        contradictingFil: ["Bihirang makita sa isang larawan ang naunang pangyayari sa pangingisda."],
        sourceIds: ["mb-2026-12-13"],
      },
      {
        title: "Other or still unknown causes",
        titleFil: "Iba pa o hindi pa alam na sanhi",
        summary: "Officials said the cause of the Romblon deaths was not yet established.",
        summaryFil: "Hindi pa naitatag ang sanhi ng mga pagkamatay sa Romblon.",
        supporting: ["Later counts still described the cause as undetermined."],
        supportingFil: ["Sa mga sumunod na bilang, hindi pa rin alam ang sanhi."],
        contradicting: [],
        contradictingFil: [],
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

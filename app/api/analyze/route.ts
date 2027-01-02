import { geminiConfigured } from "../../../src/lib/config";
import { toBriefExtraction } from "../../../src/lib/brief-map";
import { analyzeMedia } from "../../../src/lib/gemini";
import { partsFromForm } from "../../../src/lib/media";
import { mockExtraction } from "../../../src/lib/mock";
import { consumeLimit } from "../../../src/lib/rate-limit";
import { loadSampleParts } from "../../../src/lib/sample-media";
import { ensureSession, jsonWithSession } from "../../../src/lib/session";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  const session = ensureSession(request);
  try {
    const contentType = request.headers.get("content-type") ?? "";
    let language = "en";
    let note = "";
    let municipality = "";
    let sample = false;
    let parts;

    if (contentType.includes("application/json")) {
      const body = (await request.json()) as {
        language?: string;
        note?: string;
        municipality?: string;
        sample?: boolean;
      };
      language = String(body.language ?? "en").slice(0, 8);
      note = String(body.note ?? "").slice(0, 500);
      municipality = String(body.municipality ?? "").slice(0, 80);
      sample = body.sample === true;
      if (!sample) throw new Error("Add a photo, a short video, or a voice note.");
      parts = await loadSampleParts();
    } else {
      const form = await request.formData();
      language = String(form.get("language") ?? "en").slice(0, 8);
      note = String(form.get("note") ?? "").slice(0, 500);
      municipality = String(form.get("municipality") ?? "").slice(0, 80);
      sample = String(form.get("sample") ?? "") === "1";
      parts = sample && form.getAll("media").length === 0 ? await loadSampleParts() : await partsFromForm(form);
    }

    if (!geminiConfigured()) {
      return jsonWithSession(
        {
          preview: true,
          model: null,
          extraction: toBriefExtraction(mockExtraction(sample)),
          notice: "Preview mode. Gemini is not configured, so these cards are a labeled stand-in, not a live analysis.",
        },
        200,
        session.setCookie,
      );
    }

    const limit = await consumeLimit(session.sessionId, "analyze");
    if (!limit.ok) {
      return jsonWithSession({ error: "Daily analysis limit reached for this session.", retryAfterSec: limit.retryAfterSec }, 429, session.setCookie);
    }

    const result = await analyzeMedia({ parts, language, note, municipality, sample });
    return jsonWithSession(
      {
        preview: false,
        model: result.model,
        extraction: toBriefExtraction(result.extraction),
        notice: "Media was sent to Google Gemini for analysis. Free-tier inputs may be used by Google to improve its products.",
      },
      200,
      session.setCookie,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Analysis failed";
    const status = /Add a photo|Unsupported|larger|up to|at most|one video|one voice|30 seconds|video length/i.test(message) ? 400 : 502;
    return jsonWithSession({ error: message }, status, session.setCookie);
  }
}

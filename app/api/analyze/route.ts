import { geminiConfigured } from "../../../src/lib/config";
import { analyzeMedia } from "../../../src/lib/gemini";
import { partsFromForm } from "../../../src/lib/media";
import { mockExtraction } from "../../../src/lib/mock";
import { consumeLimit } from "../../../src/lib/rate-limit";
import { ensureSession, jsonWithSession } from "../../../src/lib/session";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  const session = ensureSession(request);
  try {
    const form = await request.formData();
    const language = String(form.get("language") ?? "en").slice(0, 8);
    const note = String(form.get("note") ?? "").slice(0, 500);
    const municipality = String(form.get("municipality") ?? "").slice(0, 80);
    const sample = String(form.get("sample") ?? "") === "1";
    const parts = await partsFromForm(form);

    if (!geminiConfigured()) {
      return jsonWithSession(
        {
          preview: true,
          model: null,
          extraction: mockExtraction(sample),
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
        extraction: result.extraction,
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

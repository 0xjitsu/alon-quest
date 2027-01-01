import { geminiConfigured, models } from "../../../src/lib/config";
import { createLiveSession } from "../../../src/lib/gemini";
import { consumeLimit } from "../../../src/lib/rate-limit";
import { ensureSession, jsonWithSession } from "../../../src/lib/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const session = ensureSession(request);
  const body = (await request.json().catch(() => ({}))) as { language?: string };
  if (!geminiConfigured()) {
    return jsonWithSession(
      {
        fallback: true,
        reason: "Gemini is not configured. Record a photo and a voice note instead.",
        model: models().live,
      },
      200,
      session.setCookie,
    );
  }
  const limit = await consumeLimit(session.sessionId, "live");
  if (!limit.ok) {
    return jsonWithSession(
      { fallback: true, reason: "Live session limit reached. Use a photo and voice note instead." },
      200,
      session.setCookie,
    );
  }
  try {
    const live = await createLiveSession(body.language === "fil" ? "fil" : "en");
    return jsonWithSession({ fallback: false, ...live }, 200, session.setCookie);
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Live guide unavailable";
    return jsonWithSession(
      { fallback: true, reason: `Live field guide could not start. ${reason} Use a photo and voice note instead.` },
      200,
      session.setCookie,
    );
  }
}

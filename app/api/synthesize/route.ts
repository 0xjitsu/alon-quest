import { geminiConfigured } from "../../../src/lib/config";
import { synthesizeLog } from "../../../src/lib/gemini";
import { mockSynthesis } from "../../../src/lib/mock";
import { consumeLimit } from "../../../src/lib/rate-limit";
import { observationSchema } from "../../../src/lib/schema";
import { ensureSession, jsonWithSession } from "../../../src/lib/session";
import { z } from "zod";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const bodySchema = z.object({
  language: z.string().max(8).optional(),
  municipality: z.string().max(80).optional(),
  observations: z.array(observationSchema).max(20),
});

export async function POST(request: Request) {
  const session = ensureSession(request);
  try {
    const body = bodySchema.parse(await request.json());
    if (body.observations.length === 0) {
      return jsonWithSession({ error: "Confirm at least one observation first." }, 400, session.setCookie);
    }
    if (!geminiConfigured()) {
      return jsonWithSession({ preview: true, model: null, synthesis: mockSynthesis() }, 200, session.setCookie);
    }
    const limit = await consumeLimit(session.sessionId, "analyze");
    if (!limit.ok) {
      return jsonWithSession({ error: "Daily analysis limit reached for this session." }, 429, session.setCookie);
    }
    const result = await synthesizeLog({
      observations: body.observations,
      municipality: body.municipality ?? "",
      language: body.language ?? "en",
    });
    return jsonWithSession({ preview: false, model: result.model, synthesis: result.synthesis }, 200, session.setCookie);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Synthesis failed";
    return jsonWithSession({ error: message }, 502, session.setCookie);
  }
}

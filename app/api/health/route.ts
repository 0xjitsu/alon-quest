import { geminiConfigured, models } from "../../../src/lib/config";

export const dynamic = "force-dynamic";

export async function GET() {
  const configured = geminiConfigured();
  return Response.json(
    {
      ok: true,
      app: "alon-quest",
      geminiConfigured: configured,
      preview: !configured,
      models: configured ? models() : { primary: models().primary, live: models().live, fallback: models().fallback },
    },
    { headers: { "cache-control": "no-store" } },
  );
}

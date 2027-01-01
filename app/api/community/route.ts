import { createHash, randomUUID } from "node:crypto";
import { sql } from "../../../src/lib/db";
import { ensureSession, jsonWithSession } from "../../../src/lib/session";
import { z } from "zod";

export const dynamic = "force-dynamic";

const shareSchema = z.object({
  municipality: z.string().max(80).optional().default(""),
  observations: z
    .array(
      z.object({
        category: z.string().max(40),
        label: z.string().max(120),
        confidence: z.string().max(20),
      }),
    )
    .max(12),
});

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function GET(request: Request) {
  const session = ensureSession(request);
  const rows = await sql<{ id: string; municipality: string | null; payload: unknown; created_at: string }>(
    `select id, municipality, payload, created_at from community_shares order by created_at desc limit 40`,
  );
  return jsonWithSession({ shares: rows, synthetic: false }, 200, session.setCookie);
}

export async function POST(request: Request) {
  const session = ensureSession(request);
  const body = shareSchema.parse(await request.json());
  if (body.observations.length === 0) {
    return jsonWithSession({ error: "Nothing confirmed to share." }, 400, session.setCookie);
  }
  const id = randomUUID();
  const deleteToken = randomUUID();
  await sql(
    `insert into community_shares (id, delete_token_hash, municipality, payload) values ($1, $2, $3, $4::jsonb)`,
    [id, hashToken(deleteToken), body.municipality || null, JSON.stringify({ observations: body.observations })],
  );
  return jsonWithSession({ id, deleteToken }, 200, session.setCookie);
}

export async function DELETE(request: Request) {
  const session = ensureSession(request);
  const body = z.object({ id: z.string().uuid(), deleteToken: z.string().min(8) }).parse(await request.json());
  const rows = await sql<{ delete_token_hash: string }>(`select delete_token_hash from community_shares where id = $1`, [body.id]);
  if (!rows[0] || rows[0].delete_token_hash !== hashToken(body.deleteToken)) {
    return jsonWithSession({ error: "Share not found." }, 404, session.setCookie);
  }
  await sql(`delete from community_shares where id = $1`, [body.id]);
  return jsonWithSession({ ok: true }, 200, session.setCookie);
}

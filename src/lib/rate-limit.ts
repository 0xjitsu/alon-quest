import { limits } from "./config";
import { sql } from "./db";

export type LimitKind = "analyze" | "live";

export async function consumeLimit(sessionId: string, kind: LimitKind): Promise<{ ok: true } | { ok: false; retryAfterSec: number }> {
  const cap = limits();
  const sessionCap = kind === "analyze" ? cap.analyzePerSession : cap.livePerSession;
  const globalCap = kind === "analyze" ? cap.analyzeGlobal : cap.liveGlobal;

  const sessionRows = await sql<{ n: string }>(
    `select count(*)::text as n from rate_events
     where session_id = $1 and kind = $2 and created_at > now() - interval '1 day'`,
    [sessionId, kind],
  );
  const globalRows = await sql<{ n: string }>(
    `select count(*)::text as n from rate_events
     where kind = $1 and created_at > now() - interval '1 day'`,
    [kind],
  );
  const sessionCount = Number(sessionRows[0]?.n ?? 0);
  const globalCount = Number(globalRows[0]?.n ?? 0);
  if (sessionCount >= sessionCap || globalCount >= globalCap) {
    return { ok: false, retryAfterSec: 3600 };
  }
  await sql(`insert into rate_events (session_id, kind) values ($1, $2)`, [sessionId, kind]);
  return { ok: true };
}

export function readSessionId(request: Request): string {
  const cookie = request.headers.get("cookie") ?? "";
  const match = cookie.match(/(?:^|;\s*)alon_sid=([a-zA-Z0-9_-]{8,80})/);
  if (match?.[1]) return match[1];
  return "";
}

export function newSessionId(): string {
  return crypto.randomUUID().replace(/-/g, "");
}

export function sessionCookie(id: string): string {
  return `alon_sid=${id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`;
}

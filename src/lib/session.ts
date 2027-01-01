import { newSessionId, readSessionId, sessionCookie } from "./rate-limit";

export function ensureSession(request: Request): { sessionId: string; setCookie: string | null } {
  const existing = readSessionId(request);
  if (existing) return { sessionId: existing, setCookie: null };
  const sessionId = newSessionId();
  return { sessionId, setCookie: sessionCookie(sessionId) };
}

export function jsonWithSession(body: unknown, status: number, setCookie: string | null): Response {
  const headers = new Headers({ "content-type": "application/json", "cache-control": "no-store" });
  if (setCookie) headers.append("set-cookie", setCookie);
  return new Response(JSON.stringify(body), { status, headers });
}

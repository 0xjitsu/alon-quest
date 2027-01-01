import { describe, expect, it } from "vitest";
import { consumeLimit } from "../src/lib/rate-limit";

describe("rate limits", () => {
  it("allows a session until the daily cap", async () => {
    const session = `test-${Date.now()}`;
    for (let i = 0; i < 10; i++) {
      const result = await consumeLimit(session, "analyze");
      expect(result.ok).toBe(true);
    }
    const blocked = await consumeLimit(session, "analyze");
    expect(blocked.ok).toBe(false);
  });
});

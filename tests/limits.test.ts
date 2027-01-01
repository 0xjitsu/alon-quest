import { describe, expect, it } from "vitest";
import { limits, models } from "../src/lib/config";
import { readSessionId } from "../src/lib/rate-limit";

describe("configuration", () => {
  it("keeps model identifiers configurable", () => {
    expect(models().primary).toBe("gemini-helium");
    expect(models().live).toBe("gemini-live-1");
    expect(limits().analyzePerSession).toBe(10);
    expect(limits().livePerSession).toBe(2);
  });

  it("reads the anonymous session cookie", () => {
    const request = new Request("https://example.test/api/analyze", {
      headers: { cookie: "alon_sid=abc12345" },
    });
    expect(readSessionId(request)).toBe("abc12345");
  });
});

import { readFileSync } from "node:fs";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { cleanPhoto } from "../src/lib/media";
import { mockExtraction } from "../src/lib/mock";

describe("photo cleaning", () => {
  it("strips metadata and caps the long edge", async () => {
    const input = await sharp({
      create: { width: 2400, height: 1600, channels: 3, background: "#1a6f8a" },
    }).jpeg().withMetadata({ orientation: 6 }).toBuffer();
    const cleaned = await cleanPhoto(input);
    const meta = await sharp(cleaned).metadata();
    expect(Math.max(meta.width ?? 0, meta.height ?? 0)).toBeLessThanOrEqual(1600);
    expect(meta.orientation).toBeUndefined();
    expect(meta.exif).toBeUndefined();
  });
});

describe("preview copy", () => {
  it("includes Filipino card and quest text", () => {
    const extraction = mockExtraction(true);
    expect(extraction.observations[0].labelFil).toMatch(/Damong-dagat/);
    expect(extraction.quest.choicesFil?.length).toBe(3);
    expect(extraction.safetyFlagsFil?.length).toBeGreaterThan(0);
  });
});

describe("sample media", () => {
  it("ships a short sample video", () => {
    expect(readFileSync("public/samples/sample-expedition.mp4").byteLength).toBeGreaterThan(1000);
  });
});

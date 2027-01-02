import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { assertVideoDuration, mp4DurationSeconds } from "../src/lib/duration";
import { partsFromForm } from "../src/lib/media";

describe("video duration", () => {
  it("reads the bundled sample as under 30 seconds", () => {
    const bytes = readFileSync("public/samples/sample-expedition.mp4");
    const seconds = mp4DurationSeconds(bytes);
    expect(seconds).toBeGreaterThan(10);
    expect(seconds).toBeLessThan(13);
    expect(() => assertVideoDuration(seconds)).not.toThrow();
  });

  it("rejects a clip longer than 30 seconds", async () => {
    execFileSync("ffmpeg", ["-y", "-f", "lavfi", "-i", "color=c=blue:s=320x240:d=40", "-pix_fmt", "yuv420p", "/tmp/long-clip.mp4"], { stdio: "ignore" });
    const bytes = readFileSync("/tmp/long-clip.mp4");
    expect(mp4DurationSeconds(bytes)).toBeGreaterThan(39);
    const form = new FormData();
    form.append("media", new File([bytes], "long.mp4", { type: "video/mp4" }));
    await expect(partsFromForm(form)).rejects.toThrow(/30 seconds/);
  });
});

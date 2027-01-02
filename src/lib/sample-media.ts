import { readFile } from "node:fs/promises";
import path from "node:path";
import { mediaDurationSeconds } from "./duration";
import type { MediaPart } from "./gemini";

export async function loadSampleParts(): Promise<MediaPart[]> {
  const root = path.join(process.cwd(), "public", "samples");
  const [video, voice] = await Promise.all([
    readFile(path.join(root, "sample-expedition.mp4")),
    readFile(path.join(root, "filipino-voice.mp3")),
  ]);
  return [
    {
      kind: "video",
      mimeType: "video/mp4",
      bytes: video,
      durationSec: mediaDurationSeconds(video, "video/mp4"),
    },
    {
      kind: "audio",
      mimeType: "audio/mpeg",
      bytes: voice,
      durationSec: mediaDurationSeconds(voice, "audio/mpeg"),
    },
  ];
}

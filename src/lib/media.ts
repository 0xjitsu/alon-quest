import sharp from "sharp";
import { UPLOAD } from "./config";
import type { MediaPart } from "./gemini";

const ALLOWED = new Set([...UPLOAD.photoTypes, ...UPLOAD.videoTypes, ...UPLOAD.audioTypes]);

export async function partsFromForm(form: FormData): Promise<MediaPart[]> {
  const files = form.getAll("media").filter((item): item is File => item instanceof File);
  if (files.length === 0) throw new Error("Add a photo, a short video, or a voice note.");
  if (files.length > 5) throw new Error("Send at most three photos plus one video or voice note.");

  let photos = 0;
  let videos = 0;
  let audio = 0;
  const parts: MediaPart[] = [];

  for (const file of files) {
    const mime = file.type || "application/octet-stream";
    if (!ALLOWED.has(mime)) throw new Error(`Unsupported file type: ${mime}`);
    const bytes = Buffer.from(await file.arrayBuffer());
    if (UPLOAD.photoTypes.has(mime)) {
      photos += 1;
      if (photos > UPLOAD.maxPhotos) throw new Error("Use up to 3 photos.");
      if (bytes.byteLength > UPLOAD.maxPhotoBytes) throw new Error("A photo is larger than 8 MB.");
      const cleaned = await sharp(bytes, { failOn: "none" }).rotate().jpeg({ quality: 82 }).toBuffer();
      parts.push({ kind: "image", mimeType: "image/jpeg", bytes: cleaned, durationSec: null });
    } else if (UPLOAD.videoTypes.has(mime)) {
      videos += 1;
      if (videos > 1) throw new Error("Use one video.");
      if (bytes.byteLength > UPLOAD.maxVideoBytes) throw new Error("The video is larger than 20 MB.");
      parts.push({ kind: "video", mimeType: mime === "video/quicktime" ? "video/mp4" : mime, bytes, durationSec: UPLOAD.maxVideoSeconds });
    } else {
      audio += 1;
      if (audio > 1) throw new Error("Use one voice note.");
      if (bytes.byteLength > UPLOAD.maxAudioBytes) throw new Error("The voice note is larger than 8 MB.");
      parts.push({ kind: "audio", mimeType: mime, bytes, durationSec: null });
    }
  }
  return parts;
}

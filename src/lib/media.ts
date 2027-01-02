import sharp from "sharp";
import { UPLOAD } from "./config";
import { assertVideoDuration, mediaDurationSeconds } from "./duration";
import type { MediaPart } from "./gemini";

const ALLOWED = new Set([...UPLOAD.photoTypes, ...UPLOAD.videoTypes, ...UPLOAD.audioTypes]);
const MAX_EDGE = 720;

function jpegHasExif(bytes: Buffer): boolean {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return false;
  let offset = 2;
  while (offset + 4 < bytes.length) {
    if (bytes[offset] !== 0xff) return false;
    const marker = bytes[offset + 1];
    if (marker === 0xda) return false;
    const size = bytes.readUInt16BE(offset + 2);
    if (marker === 0xe1 && bytes.subarray(offset + 4, offset + 8).toString("ascii") === "Exif") return true;
    offset += 2 + size;
  }
  return false;
}

export async function cleanPhoto(bytes: Buffer): Promise<Buffer> {
  const image = sharp(bytes, { failOn: "none", sequentialRead: true });
  const meta = await image.metadata();
  const edge = Math.max(meta.width ?? 0, meta.height ?? 0);
  const alreadyClean =
    meta.format === "jpeg" &&
    !jpegHasExif(bytes) &&
    (meta.orientation == null || meta.orientation === 1) &&
    edge > 0 &&
    edge <= MAX_EDGE;
  if (alreadyClean) return bytes;
  return image
    .rotate()
    .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 74 })
    .toBuffer();
}

async function partFromFile(file: File): Promise<MediaPart> {
  const mime = file.type || "application/octet-stream";
  if (!ALLOWED.has(mime)) throw new Error(`Unsupported file type: ${mime}`);
  const bytes = Buffer.from(await file.arrayBuffer());
  if (UPLOAD.photoTypes.has(mime)) {
    if (bytes.byteLength > UPLOAD.maxPhotoBytes) throw new Error("A photo is larger than 8 MB.");
    const cleaned = await cleanPhoto(bytes);
    return { kind: "image", mimeType: "image/jpeg", bytes: cleaned, durationSec: null };
  }
  if (UPLOAD.videoTypes.has(mime)) {
    if (bytes.byteLength > UPLOAD.maxVideoBytes) throw new Error("The video is larger than 20 MB.");
    const durationSec = mediaDurationSeconds(bytes, mime);
    assertVideoDuration(durationSec);
    return {
      kind: "video",
      mimeType: mime === "video/quicktime" ? "video/mp4" : mime,
      bytes,
      durationSec,
    };
  }
  if (bytes.byteLength > UPLOAD.maxAudioBytes) throw new Error("The voice note is larger than 8 MB.");
  return { kind: "audio", mimeType: mime, bytes, durationSec: mediaDurationSeconds(bytes, mime) };
}

export async function partsFromForm(form: FormData): Promise<MediaPart[]> {
  const files = form.getAll("media").filter((item): item is File => item instanceof File);
  if (files.length === 0) throw new Error("Add a photo, a short video, or a voice note.");
  if (files.length > 5) throw new Error("Send at most three photos plus one video or voice note.");

  const photos = files.filter((file) => UPLOAD.photoTypes.has(file.type)).length;
  const videos = files.filter((file) => UPLOAD.videoTypes.has(file.type)).length;
  const audio = files.filter((file) => UPLOAD.audioTypes.has(file.type)).length;
  if (photos > UPLOAD.maxPhotos) throw new Error("Use up to 3 photos.");
  if (videos > 1) throw new Error("Use one video.");
  if (audio > 1) throw new Error("Use one voice note.");

  return Promise.all(files.map((file) => partFromFile(file)));
}

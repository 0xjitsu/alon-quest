const MAX_VIDEO_SECONDS = 30;

function readBox(view: DataView, offset: number): { size: number; type: string; header: number } | null {
  if (offset + 8 > view.byteLength) return null;
  let size = view.getUint32(offset);
  const type = String.fromCharCode(
    view.getUint8(offset + 4),
    view.getUint8(offset + 5),
    view.getUint8(offset + 6),
    view.getUint8(offset + 7),
  );
  let header = 8;
  if (size === 1) {
    if (offset + 16 > view.byteLength) return null;
    const high = view.getUint32(offset + 8);
    const low = view.getUint32(offset + 12);
    size = high * 2 ** 32 + low;
    header = 16;
  } else if (size === 0) {
    size = view.byteLength - offset;
  }
  if (size < header) return null;
  return { size, type, header };
}

function findBox(view: DataView, start: number, end: number, type: string): { start: number; end: number } | null {
  let offset = start;
  while (offset + 8 <= end) {
    const box = readBox(view, offset);
    if (!box || offset + box.size > end) return null;
    if (box.type === type) return { start: offset + box.header, end: offset + box.size };
    offset += box.size;
  }
  return null;
}

export function mp4DurationSeconds(bytes: Uint8Array): number | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const moov = findBox(view, 0, view.byteLength, "moov");
  if (!moov) return null;
  const mvhd = findBox(view, moov.start, moov.end, "mvhd");
  if (!mvhd || mvhd.start + 20 > mvhd.end) return null;
  const version = view.getUint8(mvhd.start);
  if (version === 1) {
    if (mvhd.start + 32 > mvhd.end) return null;
    const timescale = view.getUint32(mvhd.start + 20);
    const high = view.getUint32(mvhd.start + 24);
    const low = view.getUint32(mvhd.start + 28);
    if (!timescale) return null;
    return (high * 2 ** 32 + low) / timescale;
  }
  const timescale = view.getUint32(mvhd.start + 12);
  const duration = view.getUint32(mvhd.start + 16);
  if (!timescale) return null;
  return duration / timescale;
}

function readVint(bytes: Uint8Array, offset: number): { value: number; length: number } | null {
  if (offset >= bytes.length) return null;
  const first = bytes[offset];
  if (first == null) return null;
  let length = 1;
  let mask = 0x80;
  while (length <= 8 && (first & mask) === 0) {
    length += 1;
    mask >>= 1;
  }
  if (length > 8 || offset + length > bytes.length) return null;
  let value = first & (mask - 1);
  for (let i = 1; i < length; i++) value = value * 256 + (bytes[offset + i] ?? 0);
  return { value, length };
}

export function webmDurationSeconds(bytes: Uint8Array): number | null {
  // Duration is an EBML float inside Info. Scan a bounded prefix for the element id 0x4489.
  const limit = Math.min(bytes.length - 3, 1_000_000);
  for (let i = 0; i < limit; i++) {
    if (bytes[i] !== 0x44 || bytes[i + 1] !== 0x89) continue;
    const size = readVint(bytes, i + 2);
    if (!size || (size.value !== 4 && size.value !== 8)) continue;
    const start = i + 2 + size.length;
    if (start + size.value > bytes.length) continue;
    const view = new DataView(bytes.buffer, bytes.byteOffset + start, size.value);
    const duration = size.value === 4 ? view.getFloat32(0) : view.getFloat64(0);
    if (!Number.isFinite(duration) || duration <= 0) continue;
    // WebM duration is in timecode units. The default scale is 1,000,000 ns.
    const seconds = duration / 1000;
    if (seconds > 0 && seconds < 24 * 3600) return seconds;
  }
  return null;
}

export function mediaDurationSeconds(bytes: Uint8Array, mimeType: string): number | null {
  if (mimeType.includes("webm")) return webmDurationSeconds(bytes);
  if (mimeType.includes("mp4") || mimeType.includes("quicktime") || mimeType.includes("m4a") || mimeType.includes("aac")) {
    return mp4DurationSeconds(bytes);
  }
  return mp4DurationSeconds(bytes) ?? webmDurationSeconds(bytes);
}

export function assertVideoDuration(seconds: number | null): void {
  if (seconds == null) {
    throw new Error("Could not read the video length. Use an MP4 or WebM clip of 30 seconds or less.");
  }
  if (seconds > MAX_VIDEO_SECONDS + 0.35) {
    throw new Error("Video must be 30 seconds or shorter.");
  }
}

export { MAX_VIDEO_SECONDS };

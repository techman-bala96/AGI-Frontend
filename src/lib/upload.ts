import { authHeaders, sameOrigin, completeMultipart, initMultipart, type MultipartInit } from "./api";

/**
 * Upload a file in slices. Each slice is a Blob view (`file.slice`); the whole
 * file is never copied into an ArrayBuffer.
 */
export async function uploadChunked(
  albumId: number,
  file: File,
  kind: "photo" | "footage" | "song",
  onProgress?: (ratio: number) => void
): Promise<{ key: string; size_bytes: number }> {
  const init: MultipartInit = await initMultipart(albumId, {
    filename: file.name,
    content_type: file.type || "application/octet-stream",
    size_bytes: file.size,
    kind,
  });
  const parts: Array<{ part_number: number; etag: string }> = [];
  for (let i = 0; i < init.parts.length; i++) {
    const part = init.parts[i]!;
    const start = (part.part_number - 1) * init.part_size;
    const blob = file.slice(start, Math.min(file.size, start + init.part_size));
    const res = await fetch(sameOrigin(part.upload_url), { method: "PUT", body: blob, headers: authHeaders() });
    if (!res.ok) {
      throw new Error(`Part ${part.part_number} failed (${res.status})`);
    }
    const etag = (res.headers.get("etag") || res.headers.get("x-etag") || `part-${part.part_number}`).replaceAll('"', "");
    parts.push({ part_number: part.part_number, etag });
    onProgress?.(parts.length / init.parts.length);
  }
  return completeMultipart(albumId, init.upload_id, parts);
}

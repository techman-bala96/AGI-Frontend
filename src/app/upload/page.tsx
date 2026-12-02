"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  getPresignedUploadUrl,
  registerUploadedImage,
  listAlbumImages,
  triggerAutoFill,
} from "@/lib/api";
import { BrowseShell } from "@/components/browse/BrowseShell";

function UploadPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const albumId = searchParams.get("albumId");
  const [images, setImages] = useState<
    Array<{ id: number; status: string; preview_url?: string; filename?: string }>
  >([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({});
  const [autoFilling, setAutoFilling] = useState(false);
  const [error, setError] = useState("");

  const loadImages = useCallback(async () => {
    if (!albumId) return;
    try {
      const list = await listAlbumImages(Number(albumId));
      setImages(list);
    } catch {
      setImages([]);
    }
  }, [albumId]);

  useEffect(() => {
    if (!albumId) {
      router.replace("/config");
      return;
    }
    loadImages();
  }, [albumId, router, loadImages]);

  async function handleFiles(files: FileList | null) {
    if (!albumId || !files?.length) return;
    setError("");
    setUploading(true);
    const progress: Record<string, number> = {};
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const name = file.name || `image-${i}.jpg`;
        progress[name] = 0;
        setUploadProgress((p) => ({ ...p, [name]: 0 }));
        const { upload_url, s3_key } = await getPresignedUploadUrl(
          Number(albumId),
          name,
          file.type || "image/jpeg"
        );
        const xhr = new XMLHttpRequest();
        await new Promise<void>((resolve, reject) => {
          xhr.upload.addEventListener("progress", (e) => {
            if (e.lengthComputable) {
              progress[name] = Math.round((e.loaded / e.total) * 100);
              setUploadProgress((p) => ({ ...p, [name]: progress[name]! }));
            }
          });
          xhr.addEventListener("load", () =>
            xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("Upload failed"))
          );
          xhr.addEventListener("error", () => reject(new Error("Upload failed")));
          xhr.open("PUT", upload_url);
          xhr.setRequestHeader("Content-Type", file.type || "image/jpeg");
          xhr.send(file);
        });
        progress[name] = 100;
        setUploadProgress((p) => ({ ...p, [name]: 100 }));
        await registerUploadedImage(Number(albumId), {
          filename: name,
          s3_key,
          width: undefined,
          height: undefined,
        });
      }
      await loadImages();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
      setUploadProgress({});
    }
  }

  async function handleAutoFill() {
    if (!albumId) return;
    setAutoFilling(true);
    try {
      await triggerAutoFill(Number(albumId));
      router.push(`/dashboard`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Auto-fill failed");
    } finally {
      setAutoFilling(false);
    }
  }

  if (!albumId) return null;

  return (
    <BrowseShell
      variant="app"
      footer={
        <div className="browse-dock">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-white/45">{images.length} photos</p>
            <div className="flex flex-wrap gap-2">
              <Link
                href={`/editor?albumId=${albumId}`}
                className="rounded-sm border border-white/15 px-4 py-3 text-sm font-medium text-white/80"
              >
                Photo editor
              </Link>
              <button
                type="button"
                onClick={handleAutoFill}
                disabled={uploading || images.length === 0 || autoFilling}
                className="rounded-sm bg-[var(--studio-foil)] px-6 py-3 text-sm font-semibold text-[#100e0c] disabled:opacity-40"
              >
                {autoFilling ? "Generating…" : "Generate album"}
              </button>
            </div>
          </div>
        </div>
      }
    >
      <div className="browse-rise px-4 pt-6 sm:px-6 lg:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--studio-foil)]">
          Upload
        </p>
        <h1 className="font-heading mt-2 text-3xl font-extrabold text-[var(--studio-paper)] sm:text-4xl">
          Drop the event dump
        </h1>
        <p className="mt-2 max-w-xl text-sm text-white/50 sm:text-base">
          Upload selects — edit before or after fill in the studio photo editor.
        </p>
      </div>

      {error && (
        <div className="mx-4 mt-4 rounded-sm border border-red-500/30 bg-red-950/40 px-4 py-3 text-sm text-red-200 sm:mx-8">
          {error}
        </div>
      )}

      <div className="mt-8 px-4 pb-28 sm:px-6 lg:px-8">
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-sm border border-dashed border-[var(--studio-foil)]/35 bg-white/[0.03] px-4 py-14 transition hover:border-[var(--studio-foil)]/60 hover:bg-white/[0.05]">
          <span className="font-heading text-lg font-bold text-[var(--studio-paper)]">
            {uploading ? "Uploading…" : "Tap or drop photos"}
          </span>
          <span className="mt-1 text-sm text-white/40">Works on phone and desktop</span>
          <input
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            disabled={uploading}
            onChange={(e) => handleFiles(e.target.files)}
          />
        </label>

        {Object.keys(uploadProgress).length > 0 && (
          <div className="mt-4 space-y-2">
            {Object.entries(uploadProgress).map(([name, pct]) => (
              <div key={name} className="flex items-center gap-2 text-sm">
                <span className="min-w-0 flex-1 truncate text-white/50">{name}</span>
                <div className="h-1.5 w-28 overflow-hidden rounded-full bg-white/10 sm:w-40">
                  <div className="h-full bg-[var(--studio-foil)]" style={{ width: `${pct}%` }} />
                </div>
                <span className="text-white/70">{pct}%</span>
              </div>
            ))}
          </div>
        )}

        {images.length > 0 && (
          <div className="mt-8">
            <h2 className="font-heading text-lg font-bold text-[var(--studio-paper)]">
              In the dump ({images.length})
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {images.slice(0, 20).map((img) => (
                <div
                  key={img.id}
                  className="rounded-sm border border-white/10 bg-white/[0.04] px-2 py-3 text-xs text-white/60"
                >
                  <p className="truncate font-medium text-white/80">{img.filename || img.id}</p>
                  <p className="mt-1 uppercase tracking-wide text-[10px] text-white/35">{img.status}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </BrowseShell>
  );
}

export default function UploadPage() {
  return (
    <Suspense fallback={null}>
      <UploadPageContent />
    </Suspense>
  );
}

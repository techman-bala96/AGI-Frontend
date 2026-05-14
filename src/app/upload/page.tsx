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
import { PageContainer } from "@/components/PageContainer";
import { Card } from "@/components/Card";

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
          xhr.addEventListener("load", () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("Upload failed"))));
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
    setError("");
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
    <PageContainer
      title="Image upload"
      subtitle="Upload photos; AI will analyze and match them to slots"
      backHref={`/slots?albumId=${albumId}`}
    >
      {error && (
        <div className="mb-6 rounded-xl bg-red-50 px-4 py-3 text-red-700 dark:bg-red-900/30 dark:text-red-300">
          {error}
        </div>
      )}

      <Card className="mb-6">
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 py-12 dark:border-slate-600 dark:bg-slate-800/50">
          <span className="text-lg font-medium text-slate-700 dark:text-slate-300">
            {uploading ? "Uploading…" : "Drop images or click to upload"}
          </span>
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
              <div key={name} className="flex items-center gap-2">
                <div className="min-w-[120px] truncate text-sm text-slate-600 dark:text-slate-400">
                  {name}
                </div>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                  <div
                    className="h-full bg-teal-600 transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="text-sm font-medium">{pct}%</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {images.length > 0 && (
        <Card className="mb-6">
          <h2 className="text-lg font-semibold">Uploaded images ({images.length})</h2>
          <p className="mt-1 text-sm text-slate-500">
            Status: {images.filter((i) => i.status === "ANALYZED").length} analyzed,{" "}
            {images.filter((i) => i.status !== "ANALYZED" && i.status !== "UPLOADED").length} pending
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {images.slice(0, 20).map((img) => (
              <span
                key={img.id}
                className="rounded-lg bg-slate-100 px-2 py-1 text-sm dark:bg-slate-700"
              >
                {img.filename || img.id} — {img.status}
              </span>
            ))}
            {images.length > 20 && (
              <span className="text-sm text-slate-500">+{images.length - 20} more</span>
            )}
          </div>
        </Card>
      )}

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={handleAutoFill}
          disabled={uploading || images.length === 0 || autoFilling}
          className="rounded-xl bg-teal-600 px-6 py-3 font-semibold text-white transition hover:bg-teal-700 disabled:opacity-50"
        >
          {autoFilling ? "Generating album…" : "Generate album"}
        </button>
        <Link
          href="/dashboard"
          className="rounded-xl border border-slate-300 px-6 py-3 font-medium dark:border-slate-600 dark:text-slate-300"
        >
          Dashboard
        </Link>
      </div>
    </PageContainer>
  );
}

export default function UploadPage() {
  return (
    <Suspense fallback={null}>
      <UploadPageContent />
    </Suspense>
  );
}

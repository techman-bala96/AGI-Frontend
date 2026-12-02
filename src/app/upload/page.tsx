"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  getPresignedUploadUrl,
  registerUploadedImage,
  listAlbumImages,
  triggerAutoFill,
  syncSlotRules,
  type AlbumImage,
} from "@/lib/api";
import { FLAGS } from "@/lib/flags";
import { PageContainer } from "@/components/PageContainer";
import { Card } from "@/components/Card";
import { PrimaryButton, PrimaryLink, SecondaryButton } from "@/components/ui/PrimaryButton";
import {
  PhotoEditorModal,
  type PhotoEditorSavePayload,
} from "@/components/editor/PhotoEditorModal";
import { getEventCopy } from "@/lib/event-copy";
import { loadIdentityStore } from "@/lib/identity-store";
import { resolveRolePack } from "@/lib/role-packs";

type LocalDraft = {
  id: string;
  file: File;
  previewUrl: string;
  editedPreviewUrl?: string;
  editPayload?: PhotoEditorSavePayload;
  rejected?: boolean;
  uploadedImageId?: number;
};

function UploadPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const albumId = searchParams.get("albumId");
  const [images, setImages] = useState<AlbumImage[]>([]);
  const [drafts, setDrafts] = useState<LocalDraft[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({});
  const [autoFilling, setAutoFilling] = useState(false);
  const [error, setError] = useState("");
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [packId, setPackId] = useState("wedding");

  const copy = getEventCopy(packId);
  const editingDraft = drafts.find((d) => d.id === editingDraftId);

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
    const store = loadIdentityStore(albumId);
    setPackId(resolveRolePack(store.eventSlug, store.activePackIds).id);
    void loadImages();
  }, [albumId, router, loadImages]);

  useEffect(() => {
    return () => {
      drafts.forEach((d) => {
        URL.revokeObjectURL(d.previewUrl);
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handlePickFiles(files: FileList | null) {
    if (!files?.length) return;
    const next: LocalDraft[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i]!;
      next.push({
        id: `${Date.now()}-${i}-${file.name}`,
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }
    setDrafts((d) => [...d, ...next]);
  }

  async function uploadDraft(draft: LocalDraft) {
    if (!albumId || draft.rejected) return;
    const name = draft.file.name || "image.jpg";
    const blob = draft.editedPreviewUrl
      ? await (await fetch(draft.editedPreviewUrl)).blob()
      : draft.file;
    const contentType = blob.type || draft.file.type || "image/jpeg";
    setUploadProgress((p) => ({ ...p, [name]: 0 }));
    const { upload_url, s3_key } = await getPresignedUploadUrl(
      Number(albumId),
      name,
      contentType
    );
    await new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.upload.addEventListener("progress", (e) => {
        if (e.lengthComputable) {
          setUploadProgress((p) => ({
            ...p,
            [name]: Math.round((e.loaded / e.total) * 100),
          }));
        }
      });
      xhr.addEventListener("load", () =>
        xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("Upload failed"))
      );
      xhr.addEventListener("error", () => reject(new Error("Upload failed")));
      xhr.open("PUT", upload_url);
      xhr.setRequestHeader("Content-Type", contentType);
      xhr.send(blob);
    });
    setUploadProgress((p) => ({ ...p, [name]: 100 }));
    const registered = await registerUploadedImage(Number(albumId), {
      filename: name,
      s3_key,
    });
    setDrafts((list) =>
      list.map((d) => (d.id === draft.id ? { ...d, uploadedImageId: registered.id } : d))
    );
  }

  async function handleUploadAll() {
    if (!albumId) return;
    const pending = drafts.filter((d) => !d.rejected && !d.uploadedImageId);
    if (!pending.length) {
      setError("Add photos first (or all drafts are already uploaded / rejected).");
      return;
    }
    setError("");
    setUploading(true);
    try {
      for (const draft of pending) {
        await uploadDraft(draft);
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
      if (FLAGS.SYNC_SLOT_RULES) {
        await syncSlotRules(Number(albumId)).catch(() => undefined);
      }
      await triggerAutoFill(Number(albumId));
      router.push(`/review?albumId=${albumId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Auto-fill failed");
    } finally {
      setAutoFilling(false);
    }
  }

  function saveLocalEdit(payload: PhotoEditorSavePayload) {
    if (!editingDraftId) return;
    setDrafts((list) =>
      list.map((d) =>
        d.id === editingDraftId
          ? {
              ...d,
              editPayload: payload,
              editedPreviewUrl: payload.previewDataUrl || d.editedPreviewUrl,
            }
          : d
      )
    );
  }

  if (!albumId) return null;

  return (
    <PageContainer
      title={copy.uploadTitle}
      subtitle={copy.uploadSubtitle}
      backHref={`/slots?albumId=${albumId}`}
      albumId={albumId}
      step="upload"
      wide
    >
      {error && (
        <div className="mb-6 rounded-xl bg-red-50 px-4 py-3 text-red-700 dark:bg-red-900/30 dark:text-red-300">
          {error}
        </div>
      )}

      <Card className="mb-6">
        <label className="flex min-h-[160px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-10 transition hover:border-teal-400 dark:border-slate-600 dark:bg-slate-800/50">
          <span className="text-lg font-medium text-slate-700 dark:text-slate-300">
            Drop selects or tap to add photos
          </span>
          <span className="mt-2 text-sm text-slate-500">
            Edit before upload · mark rejects · then push to library
          </span>
          <input
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            disabled={uploading}
            onChange={(e) => handlePickFiles(e.target.files)}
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
                  <div className="h-full bg-teal-600 transition-all" style={{ width: `${pct}%` }} />
                </div>
                <span className="text-sm font-medium">{pct}%</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {drafts.length > 0 && (
        <Card className="mb-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-heading text-lg font-semibold">
              Pre-upload set ({drafts.filter((d) => !d.rejected).length})
            </h2>
            <PrimaryButton onClick={handleUploadAll} disabled={uploading}>
              {uploading ? "Uploading…" : "Upload edited set"}
            </PrimaryButton>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {drafts.map((d) => (
              <div
                key={d.id}
                className={`overflow-hidden rounded-xl border ${
                  d.rejected
                    ? "border-red-300 opacity-60"
                    : d.uploadedImageId
                      ? "border-teal-400"
                      : "border-slate-200 dark:border-slate-700"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={d.editedPreviewUrl || d.previewUrl}
                  alt={d.file.name}
                  className="aspect-square w-full object-cover"
                />
                <div className="space-y-1 p-2">
                  <p className="truncate text-xs text-slate-500">{d.file.name}</p>
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      className="rounded-md bg-teal-600 px-2 py-1 text-[11px] font-semibold text-white"
                      onClick={() => setEditingDraftId(d.id)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="rounded-md bg-slate-200 px-2 py-1 text-[11px] font-semibold dark:bg-slate-700"
                      onClick={() =>
                        setDrafts((list) =>
                          list.map((x) =>
                            x.id === d.id ? { ...x, rejected: !x.rejected } : x
                          )
                        )
                      }
                    >
                      {d.rejected ? "Unreject" : "Reject"}
                    </button>
                  </div>
                  {d.editPayload && (
                    <p className="text-[10px] font-medium text-teal-700 dark:text-teal-300">
                      Edited · use for fill
                    </p>
                  )}
                  {d.uploadedImageId && (
                    <p className="text-[10px] font-medium text-slate-500">In library #{d.uploadedImageId}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {images.length > 0 && (
        <Card className="mb-6">
          <h2 className="font-heading text-lg font-semibold">
            Library ({images.length})
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {images.filter((i) => i.status === "ANALYZED").length} analyzed ·{" "}
            {images.filter((i) => i.status === "UPLOADED").length} uploaded
          </p>
          <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5">
            {images.slice(0, 30).map((img) => (
              <div
                key={img.id}
                className="overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800"
              >
                {img.preview_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={img.preview_url}
                    alt={img.filename || String(img.id)}
                    className="aspect-square w-full object-cover"
                  />
                ) : (
                  <div className="flex aspect-square items-center justify-center p-2 text-center text-[10px] text-slate-500">
                    {img.filename || img.id}
                    <br />
                    {img.status}
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <PrimaryButton
          onClick={handleAutoFill}
          disabled={uploading || (images.length === 0 && drafts.every((d) => !d.uploadedImageId)) || autoFilling}
        >
          {autoFilling ? "Generating album…" : "Generate album (auto-fill)"}
        </PrimaryButton>
        <PrimaryLink href={`/review?albumId=${albumId}`}>Open review editor</PrimaryLink>
        <SecondaryButton onClick={() => router.push("/dashboard")}>Dashboard</SecondaryButton>
      </div>

      {editingDraft && (
        <PhotoEditorModal
          open
          title={`Edit before upload · ${editingDraft.file.name}`}
          imageUrl={editingDraft.editedPreviewUrl || editingDraft.previewUrl}
          initialEdit={editingDraft.editPayload?.edit_params}
          initialCrop={editingDraft.editPayload?.crop_data}
          initialRotation={editingDraft.editPayload?.rotation}
          onClose={() => setEditingDraftId(null)}
          onSave={async (payload) => saveLocalEdit(payload)}
        />
      )}
    </PageContainer>
  );
}

export default function UploadPage() {
  return (
    <Suspense
      fallback={
        <PageContainer title="Upload">
          <p className="text-slate-600">Loading…</p>
        </PageContainer>
      }
    >
      <UploadPageContent />
    </Suspense>
  );
}

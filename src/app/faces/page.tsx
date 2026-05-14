"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  listIdentities,
  createIdentity,
  getIdentitySampleUploadUrl,
  finalizeIdentityFromSamples,
} from "@/lib/api";
import { PageContainer } from "@/components/PageContainer";
import { Card } from "@/components/Card";

const DEFAULT_ROLES = [
  "Groom",
  "Bride",
  "Groom Father",
  "Groom Mother",
  "Bride Father",
  "Bride Mother",
  "Siblings",
];

function FaceRegistrationPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const albumId = searchParams.get("albumId");
  const [identities, setIdentities] = useState<
    Array<{ id: number; label: string; has_centroid: boolean; sample_image_ids?: unknown[] }>
  >([]);
  const [newLabel, setNewLabel] = useState("");
  const [newRole, setNewRole] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [uploadingId, setUploadingId] = useState<number | null>(null);
  const [sampleKeysByIdentity, setSampleKeysByIdentity] = useState<Record<number, string[]>>({});

  useEffect(() => {
    if (!albumId) {
      router.replace("/config");
      return;
    }
    load();
  }, [albumId, router]);

  async function load() {
    if (!albumId) return;
    try {
      const list = await listIdentities(Number(albumId));
      setIdentities(list);
    } catch {
      setError("Failed to load identities");
    } finally {
      setLoading(false);
    }
  }

  async function handleAddIdentity(e: React.FormEvent) {
    e.preventDefault();
    if (!albumId) return;
    const label = (newRole || newLabel).trim() || newLabel.trim();
    if (!label) {
      setError("Enter a name or role.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      const created = await createIdentity(Number(albumId), label);
      setIdentities((prev) => [...prev, { ...created, sample_image_ids: [] }]);
      setNewLabel("");
      setNewRole("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to add");
    } finally {
      setSaving(false);
    }
  }

  async function handleFileSelect(identityId: number, files: FileList | null) {
    if (!albumId || !files?.length) return;
    setError("");
    setUploadingId(identityId);
    const keys: string[] = [];
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const { upload_url, key } = await getIdentitySampleUploadUrl(
          Number(albumId),
          identityId,
          file.name
        );
        await fetch(upload_url, {
          method: "PUT",
          body: file,
          headers: { "Content-Type": file.type },
        });
        keys.push(key);
      }
      setSampleKeysByIdentity((prev) => ({
        ...prev,
        [identityId]: [...(prev[identityId] || []), ...keys],
      }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploadingId(null);
    }
  }

  async function handleFinalize(identityId: number) {
    if (!albumId) return;
    const keys = sampleKeysByIdentity[identityId];
    if (!keys?.length) {
      setError("Upload at least one sample photo first.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      await finalizeIdentityFromSamples(Number(albumId), identityId, keys);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Finalize failed");
    } finally {
      setSaving(false);
    }
  }

  if (!albumId) return null;
  if (loading) {
    return (
      <PageContainer title="Face registration" backHref={`/background?albumId=${albumId}`}>
        <p className="text-slate-600">Loading…</p>
      </PageContainer>
    );
  }

  return (
    <PageContainer
      title="Face registration"
      subtitle="Add people and upload photos (single or bulk). Faces are detected from your photos for smart placement."
      backHref={`/background?albumId=${albumId}`}
    >
      {error && (
        <div className="mb-6 rounded-xl bg-red-50 px-4 py-3 text-red-700 dark:bg-red-900/30 dark:text-red-300">
          {error}
        </div>
      )}

      <Card className="mb-6">
        <h2 className="text-lg font-semibold">Add person</h2>
        <p className="mt-1 text-sm text-slate-500">
          Enter a name or role, then upload one or more reference photos. Faces will be detected from the uploads.
        </p>
        <form onSubmit={handleAddIdentity} className="mt-3 flex flex-wrap gap-3">
          <input
            type="text"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder="Name or custom label"
            className="cursor-pointer rounded-lg border border-slate-300 px-4 py-2 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
          />
          <select
            value={newRole}
            onChange={(e) => setNewRole(e.target.value)}
            className="cursor-pointer rounded-lg border border-slate-300 px-4 py-2 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
          >
            <option value="">Custom</option>
            {DEFAULT_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={saving}
            className="cursor-pointer rounded-xl bg-teal-600 px-4 py-2 font-medium text-white hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Add
          </button>
        </form>
      </Card>

      <div className="space-y-4">
        {identities.map((ident) => (
          <Card key={ident.id}>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="font-medium">{ident.label}</p>
                <p className="text-sm text-slate-500">
                  {ident.has_centroid
                    ? "Ready (faces detected and saved)"
                    : (sampleKeysByIdentity[ident.id]?.length || 0) > 0
                      ? `${sampleKeysByIdentity[ident.id].length} photo(s) — click Finalize to detect faces`
                      : "Upload one or more photos (single or bulk)"}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <label className="cursor-pointer rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium transition hover:border-teal-400 dark:border-slate-600 dark:text-slate-300">
                  {uploadingId === ident.id ? "Uploading…" : "Upload (single or bulk)"}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => handleFileSelect(ident.id, e.target.files)}
                  />
                </label>
                {((sampleKeysByIdentity[ident.id]?.length ?? 0) > 0 && !ident.has_centroid) && (
                  <button
                    type="button"
                    onClick={() => handleFinalize(ident.id)}
                    disabled={saving}
                    className="cursor-pointer rounded-xl bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Finalize (detect faces)
                  </button>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>

      <div className="mt-8 flex flex-wrap gap-3 border-t border-slate-200 pt-6 dark:border-slate-700">
        <Link
          href={`/slots?albumId=${albumId}`}
          className="cursor-pointer rounded-xl bg-teal-600 px-6 py-3 font-semibold text-white shadow-md transition duration-200 hover:scale-[1.02] hover:bg-teal-700 hover:shadow-lg"
        >
          Next
        </Link>
        <Link
          href={`/background?albumId=${albumId}`}
          className="cursor-pointer rounded-xl border border-slate-300 px-6 py-3 font-medium transition duration-200 hover:scale-[1.02] hover:border-teal-400 hover:shadow dark:border-slate-600 dark:text-slate-300"
        >
          Back
        </Link>
      </div>
    </PageContainer>
  );
}

export default function FaceRegistrationPage() {
  return (
    <Suspense fallback={null}>
      <FaceRegistrationPageContent />
    </Suspense>
  );
}

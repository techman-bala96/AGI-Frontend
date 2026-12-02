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
import { BrowseShell } from "@/components/browse/BrowseShell";

const DEFAULT_ROLES = [
  "Groom",
  "Bride",
  "Groom Father",
  "Groom Mother",
  "Bride Father",
  "Bride Mother",
  "Siblings",
  "Child",
  "Parents",
  "Colleagues",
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
      setError("Failed to load people");
    } finally {
      setLoading(false);
    }
  }

  async function handleAddIdentity(e: React.FormEvent) {
    e.preventDefault();
    if (!albumId || (!newLabel.trim() && !newRole)) return;
    setSaving(true);
    setError("");
    try {
      await createIdentity(Number(albumId), newLabel.trim() || newRole);
      setNewLabel("");
      setNewRole("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add");
    } finally {
      setSaving(false);
    }
  }

  async function handleFileSelect(identityId: number, files: FileList | null) {
    if (!albumId || !files?.length) return;
    setUploadingId(identityId);
    setError("");
    try {
      const keys: string[] = [];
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
          headers: { "Content-Type": file.type || "image/jpeg" },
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

  return (
    <BrowseShell
      variant="app"
      footer={
        <div className="browse-dock">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-white/45">{identities.length} people registered</p>
            <Link
              href={`/slots?albumId=${albumId}`}
              className="rounded-sm bg-[var(--studio-foil)] px-6 py-3 text-sm font-semibold text-[#100e0c]"
            >
              Next · slots
            </Link>
          </div>
        </div>
      }
    >
      <div className="browse-rise px-4 pt-6 sm:px-6 lg:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--studio-foil)]">
          Faces & roles
        </p>
        <h1 className="font-heading mt-2 text-3xl font-extrabold text-[var(--studio-paper)] sm:text-4xl">
          Who belongs in this album
        </h1>
        <p className="mt-2 max-w-xl text-sm text-white/50 sm:text-base">
          Register face crops and event roles — not wedding-only. Upload references, then finalize.
        </p>
      </div>

      {error && (
        <div className="mx-4 mt-4 rounded-sm border border-red-500/30 bg-red-950/40 px-4 py-3 text-sm text-red-200 sm:mx-6 lg:mx-8">
          {error}
        </div>
      )}

      {loading ? (
        <div className="px-4 pt-8 sm:px-8">
          <div className="browse-shimmer h-24 rounded-sm" />
        </div>
      ) : (
        <div className="mt-8 space-y-4 px-4 pb-28 sm:px-6 lg:px-8">
          <form
            onSubmit={handleAddIdentity}
            className="flex flex-col gap-3 rounded-sm border border-white/10 bg-white/[0.03] p-4 sm:flex-row sm:flex-wrap sm:items-end"
          >
            <label className="min-w-[10rem] flex-1">
              <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-white/40">
                Name
              </span>
              <input
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                className="browse-field"
                placeholder="Name"
              />
            </label>
            <label className="min-w-[10rem]">
              <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-white/40">
                Role
              </span>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value)}
                className="browse-field"
              >
                <option value="">Custom</option>
                {DEFAULT_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              disabled={saving}
              className="rounded-sm bg-[var(--studio-foil)] px-5 py-3 text-sm font-semibold text-[#100e0c] disabled:opacity-50"
            >
              Add person
            </button>
          </form>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {identities.map((ident) => (
              <div
                key={ident.id}
                className="rounded-sm border border-white/10 bg-white/[0.03] p-4 transition hover:border-[var(--studio-foil)]/35"
              >
                <p className="font-heading text-lg font-bold text-[var(--studio-paper)]">{ident.label}</p>
                <p className="mt-1 text-xs text-white/45">
                  {ident.has_centroid
                    ? "Ready — faces saved"
                    : `${sampleKeysByIdentity[ident.id]?.length || 0} photo(s)`}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <label className="cursor-pointer rounded-sm border border-white/15 px-3 py-1.5 text-xs font-medium text-white/70 hover:border-[var(--studio-foil)]/40">
                    {uploadingId === ident.id ? "Uploading…" : "Upload"}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => handleFileSelect(ident.id, e.target.files)}
                    />
                  </label>
                  {(sampleKeysByIdentity[ident.id]?.length ?? 0) > 0 && !ident.has_centroid && (
                    <button
                      type="button"
                      onClick={() => handleFinalize(ident.id)}
                      className="rounded-sm bg-white/10 px-3 py-1.5 text-xs font-medium text-white"
                    >
                      Finalize
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <Link href={`/background?albumId=${albumId}`} className="inline-block text-sm text-white/40 hover:text-white">
            ← Background
          </Link>
          <Link
            href={`/editor?albumId=${albumId}`}
            className="ml-4 inline-block text-sm text-[var(--studio-foil)] hover:underline"
          >
            Open photo editor
          </Link>
        </div>
      )}
    </BrowseShell>
  );
}

export default function FaceRegistrationPage() {
  return (
    <Suspense fallback={null}>
      <FaceRegistrationPageContent />
    </Suspense>
  );
}

"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  listIdentities,
  createIdentity,
  getIdentitySampleUploadUrl,
  finalizeIdentityFromSamples,
} from "@/lib/api";
import { StudioShell } from "@/components/browse/StudioShell";

/** Event role pack chips — plus custom name. */
const ROLE_PACK = ["Bride", "Groom", "Amma", "Appa", "Sibling", "Friends"];

type DetectedFace = {
  id: string;
  /** Normalized box 0–1 within source image; null = full frame */
  box: { x: number; y: number; width: number; height: number } | null;
  role: string;
  customName: string;
  registering: boolean;
  registeredLabel?: string;
};

type FlowStep = "upload" | "detect" | "register";

type IdentityRow = {
  id: number;
  label: string;
  has_centroid: boolean;
  sample_image_ids?: unknown[];
};

async function detectFacesInImage(
  img: HTMLImageElement
): Promise<Array<{ x: number; y: number; width: number; height: number }>> {
  // Chromium Shape Detection API when available
  const FaceDetectorCtor = (
    globalThis as unknown as {
      FaceDetector?: new (opts?: {
        fastMode?: boolean;
        maxDetectedFaces?: number;
      }) => { detect: (source: ImageBitmapSource) => Promise<Array<{ boundingBox: DOMRectReadOnly }>> };
    }
  ).FaceDetector;

  if (FaceDetectorCtor) {
    try {
      const detector = new FaceDetectorCtor({ fastMode: true, maxDetectedFaces: 12 });
      const results = await detector.detect(img);
      if (results.length) {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        return results.map((r) => ({
          x: r.boundingBox.x / w,
          y: r.boundingBox.y / h,
          width: r.boundingBox.width / w,
          height: r.boundingBox.height / h,
        }));
      }
    } catch {
      /* fall through to heuristic */
    }
  }

  // Heuristic for group/single when detector unavailable:
  // one centered crop for single; two side-by-side for wider images.
  const aspect = (img.naturalWidth || 1) / (img.naturalHeight || 1);
  if (aspect >= 1.25) {
    return [
      { x: 0.06, y: 0.12, width: 0.4, height: 0.72 },
      { x: 0.54, y: 0.12, width: 0.4, height: 0.72 },
    ];
  }
  return [{ x: 0.18, y: 0.1, width: 0.64, height: 0.78 }];
}

function FaceRegistrationPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const albumId = searchParams.get("albumId");
  const isDemo = searchParams.get("demo") === "1";
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [identities, setIdentities] = useState<IdentityRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [step, setStep] = useState<FlowStep>("upload");
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [detecting, setDetecting] = useState(false);
  const [faces, setFaces] = useState<DetectedFace[]>([]);
  const [savingAll, setSavingAll] = useState(false);

  useEffect(() => {
    if (!albumId) {
      router.replace("/config");
      return;
    }
    load();
  }, [albumId, router]);

  useEffect(() => {
    return () => {
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    };
  }, [sourceUrl]);

  async function load() {
    if (!albumId) return;
    try {
      if (isDemo) {
        setIdentities([]);
      } else {
        const list = await listIdentities(Number(albumId));
        setIdentities(list);
      }
    } catch {
      setError("Failed to load registered people");
    } finally {
      setLoading(false);
    }
  }

  function resetSource() {
    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    setSourceFile(null);
    setSourceUrl(null);
    setFaces([]);
    setStep("upload");
    setDetecting(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handlePhotoChosen(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setError("");
    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    const url = URL.createObjectURL(file);
    setSourceFile(file);
    setSourceUrl(url);
    setFaces([]);
    setStep("detect");
    setDetecting(true);

    const img = new Image();
    img.onload = async () => {
      try {
        const boxes = await detectFacesInImage(img);
        setFaces(
          boxes.map((box, i) => ({
            id: `face-${Date.now()}-${i}`,
            box,
            role: "",
            customName: "",
            registering: false,
          }))
        );
        setStep("register");
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not detect faces");
        setFaces([
          {
            id: `face-${Date.now()}`,
            box: null,
            role: "",
            customName: "",
            registering: false,
          },
        ]);
        setStep("register");
      } finally {
        setDetecting(false);
      }
    };
    img.onerror = () => {
      setDetecting(false);
      setError("Could not read that photo");
      resetSource();
    };
    img.src = url;
  }

  function updateFace(id: string, patch: Partial<DetectedFace>) {
    setFaces((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  }

  function faceLabel(face: DetectedFace): string {
    return (face.customName.trim() || face.role).trim();
  }

  async function registerFace(face: DetectedFace) {
    if (!albumId || !sourceFile) return;
    const label = faceLabel(face);
    if (!label) {
      setError("Pick an event role or enter a custom name for each face.");
      return;
    }
    updateFace(face.id, { registering: true });
    setError("");
    try {
      if (isDemo) {
        setIdentities((prev) => [
          ...prev,
          {
            id: Date.now() + Math.floor(Math.random() * 1000),
            label,
            has_centroid: true,
          },
        ]);
        updateFace(face.id, { registering: false, registeredLabel: label });
        return;
      }
      const created = await createIdentity(Number(albumId), label);
      const { upload_url, key } = await getIdentitySampleUploadUrl(
        Number(albumId),
        created.id,
        sourceFile.name || "face.jpg"
      );
      await fetch(upload_url, {
        method: "PUT",
        body: sourceFile,
        headers: { "Content-Type": sourceFile.type || "image/jpeg" },
      });
      await finalizeIdentityFromSamples(Number(albumId), created.id, [key]);
      updateFace(face.id, { registering: false, registeredLabel: label });
      await load();
    } catch (e) {
      updateFace(face.id, { registering: false });
      setError(e instanceof Error ? e.message : "Could not register face");
    }
  }

  async function registerAllPending() {
    setSavingAll(true);
    for (const face of faces) {
      if (face.registeredLabel) continue;
      if (!faceLabel(face)) continue;
      await registerFace(face);
    }
    setSavingAll(false);
  }

  function addManualFace() {
    setFaces((prev) => [
      ...prev,
      {
        id: `face-${Date.now()}-${prev.length}`,
        box: null,
        role: "",
        customName: "",
        registering: false,
      },
    ]);
    setStep("register");
  }

  if (!albumId) return null;

  const pendingCount = faces.filter((f) => !f.registeredLabel).length;
  const registeredFromBatch = faces.filter((f) => f.registeredLabel).length;

  return (
    <StudioShell
      footer={
        <div className="browse-dock">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-white/45">
              {identities.length} people registered
              {faces.length > 0 ? ` · ${registeredFromBatch}/${faces.length} from this photo` : ""}
            </p>
            <Link
              href={`/slots?albumId=${albumId}${isDemo ? "&demo=1" : ""}`}
              className="rounded-sm bg-[var(--studio-foil)] px-6 py-3 text-sm font-semibold text-[#100e0c]"
            >
              Next · slots
            </Link>
          </div>
        </div>
      }
    >
      <div className="browse-rise px-4 pt-6 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl text-[var(--studio-foil)] sm:text-4xl md:text-5xl">
              Face registration
            </h1>
            <p className="mt-2 max-w-xl text-sm text-white/50 sm:text-base">
              Upload a photo (group or single), detect faces, then register each with an event role
              or a custom name.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-sm bg-[var(--studio-foil)] px-5 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-[#100e0c] transition hover:brightness-110">
            Upload photo
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handlePhotoChosen(e.target.files)}
            />
          </label>
        </div>
        <div className="studio-flourish mt-5 max-w-sm" aria-hidden />

        <ol className="mt-6 flex flex-wrap gap-2 text-[10px] font-semibold uppercase tracking-[0.14em]">
          {(
            [
              ["upload", "1 · Upload"],
              ["detect", "2 · Detect"],
              ["register", "3 · Name & register"],
            ] as const
          ).map(([key, label]) => {
            const done =
              (key === "upload" && !!sourceFile) ||
              (key === "detect" && faces.length > 0 && !detecting) ||
              (key === "register" && registeredFromBatch > 0);
            return (
              <li
                key={key}
                className={`rounded-full px-3 py-1.5 ring-1 ${
                  step === key
                    ? "bg-[var(--studio-foil)] text-[#100e0c] ring-[var(--studio-foil)]"
                    : done
                      ? "text-[var(--studio-foil)] ring-[var(--studio-foil)]/40"
                      : "text-white/35 ring-white/10"
                }`}
              >
                {label}
              </li>
            );
          })}
        </ol>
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
        <div className="mt-8 space-y-8 px-4 pb-28 sm:px-6 lg:px-8">
          {!sourceFile && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="studio-gold-grid-card flex w-full cursor-pointer flex-col items-center justify-center gap-3 rounded-sm px-6 py-16 text-center"
            >
              <p className="font-display text-2xl text-[var(--studio-foil)]">Upload a photo</p>
              <p className="max-w-md text-sm text-white/50">
                Group or single. We detect faces in the photo, then you name each one with a role
                pack or custom label.
              </p>
              <span className="studio-outline-btn mt-2 rounded-sm px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.12em]">
                Choose image
              </span>
            </button>
          )}

          {sourceUrl && (
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
              <div className="studio-gold-grid-card overflow-hidden rounded-sm p-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--studio-foil)]">
                    {detecting ? "Detecting faces…" : "Source photo"}
                  </p>
                  <button
                    type="button"
                    onClick={resetSource}
                    className="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/40 hover:text-white"
                  >
                    Clear
                  </button>
                </div>
                <div className="relative overflow-hidden rounded-sm bg-black/40">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={sourceUrl} alt="Uploaded for face detection" className="max-h-[420px] w-full object-contain" />
                  {faces.map((f, i) =>
                    f.box ? (
                      <span
                        key={f.id}
                        className="pointer-events-none absolute border border-[var(--studio-foil)] bg-[var(--studio-foil)]/10"
                        style={{
                          left: `${f.box.x * 100}%`,
                          top: `${f.box.y * 100}%`,
                          width: `${f.box.width * 100}%`,
                          height: `${f.box.height * 100}%`,
                        }}
                      >
                        <span className="absolute -left-0.5 -top-5 rounded-sm bg-[var(--studio-foil)] px-1.5 py-0.5 text-[9px] font-bold text-[#100e0c]">
                          {i + 1}
                        </span>
                      </span>
                    ) : null
                  )}
                </div>
                {detecting && (
                  <p className="mt-3 text-center text-xs text-white/45">Identifying faces in this photo…</p>
                )}
              </div>

              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/40">
                    Detected faces · name &amp; register
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={addManualFace}
                      className="rounded-sm border border-white/15 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-white/60 hover:border-[var(--studio-foil)]/40"
                    >
                      Add face
                    </button>
                    {pendingCount > 0 && (
                      <button
                        type="button"
                        disabled={savingAll}
                        onClick={registerAllPending}
                        className="rounded-sm bg-[var(--studio-foil)] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#100e0c] disabled:opacity-40"
                      >
                        {savingAll ? "Registering…" : "Register all named"}
                      </button>
                    )}
                  </div>
                </div>

                {faces.length === 0 && !detecting && (
                  <p className="text-sm text-white/45">No faces yet — upload a photo to detect.</p>
                )}

                {faces.map((face, index) => {
                  const label = faceLabel(face);
                  const done = !!face.registeredLabel;
                  return (
                    <div
                      key={face.id}
                      className="rounded-sm border border-white/10 bg-white/[0.03] p-4"
                    >
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <p className="font-heading text-sm font-bold text-[var(--studio-paper)]">
                          Face {index + 1}
                          {done ? (
                            <span className="ml-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--studio-foil)]">
                              Registered · {face.registeredLabel}
                            </span>
                          ) : null}
                        </p>
                      </div>

                      <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/40">
                        Event role pack
                      </p>
                      <div className="mb-3 flex flex-wrap gap-1.5">
                        {ROLE_PACK.map((role) => {
                          const active = face.role === role && !face.customName.trim();
                          return (
                            <button
                              key={role}
                              type="button"
                              disabled={done}
                              onClick={() =>
                                updateFace(face.id, { role, customName: "" })
                              }
                              className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                                active
                                  ? "bg-[var(--studio-foil)] text-[#100e0c]"
                                  : "bg-white/[0.05] text-white/70 ring-1 ring-white/10 hover:ring-[var(--studio-foil)]/40"
                              } disabled:opacity-40`}
                            >
                              {role}
                            </button>
                          );
                        })}
                      </div>

                      <label className="block">
                        <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-white/40">
                          Or custom name
                        </span>
                        <input
                          value={face.customName}
                          disabled={done}
                          onChange={(e) =>
                            updateFace(face.id, {
                              customName: e.target.value,
                              role: e.target.value.trim() ? "" : face.role,
                            })
                          }
                          placeholder="e.g. Uncle Ravi"
                          className="browse-field"
                        />
                      </label>

                      {!done && (
                        <button
                          type="button"
                          disabled={face.registering || !label}
                          onClick={() => registerFace(face)}
                          className="mt-3 rounded-sm bg-[var(--studio-foil)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.1em] text-[#100e0c] disabled:opacity-40"
                        >
                          {face.registering ? "Registering…" : `Register as ${label || "…"}`}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <section>
            <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/40">
              Registered people
            </p>
            {identities.length === 0 ? (
              <p className="text-sm text-white/40">None yet — upload a photo to start.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {identities.map((ident) => (
                  <div
                    key={ident.id}
                    className="studio-gold-grid-card flex min-h-[5rem] flex-col justify-end rounded-sm p-4"
                  >
                    <p className="font-heading text-lg font-bold text-[var(--studio-foil)]">
                      {ident.label}
                    </p>
                    <p className="mt-1 text-[10px] uppercase tracking-wider text-white/40">
                      {ident.has_centroid ? "Ready for slots" : "Pending samples"}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <div className="flex flex-wrap gap-4 text-sm">
            <Link
              href={`/background?albumId=${albumId}${isDemo ? "&demo=1" : ""}`}
              className="text-white/40 hover:text-white"
            >
              ← Background
            </Link>
            <Link
              href={`/editor?albumId=${albumId}${isDemo ? "&demo=1" : ""}`}
              className="text-[var(--studio-foil)] hover:underline"
            >
              Open photo editor
            </Link>
          </div>
        </div>
      )}
    </StudioShell>
  );
}

export default function FaceRegistrationPage() {
  return (
    <Suspense fallback={null}>
      <FaceRegistrationPageContent />
    </Suspense>
  );
}

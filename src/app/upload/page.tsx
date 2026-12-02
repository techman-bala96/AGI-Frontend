"use client";

import { useState, useEffect, useCallback, useMemo, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  getPresignedUploadUrl,
  registerUploadedImage,
  listAlbumImages,
  triggerAutoFill,
  listAlbumSheets,
  listIdentities,
  createSlotRule,
  getSlotRule,
  updateSlotRule,
} from "@/lib/api";
import { StudioShell } from "@/components/browse/StudioShell";
import {
  loadSlotRequirements,
  saveSlotRequirements,
  setSlotFaceLevel,
  getSlotFaceLevel,
  evaluateSlotMatches,
  humanizeSlotLabel,
  isGroupSlot,
  type AlbumSlotRequirementsState,
  type FaceRequirementLevel,
} from "@/lib/slotRequirements";

type Identity = { id: number; label: string; has_centroid?: boolean };
type FlatSlot = {
  id: number;
  slot_id_in_layout: string;
  label: string;
  sheetOrder: number;
};

const DEMO_IDENTITIES: Identity[] = [
  { id: 1001, label: "Bride", has_centroid: true },
  { id: 1002, label: "Groom", has_centroid: true },
  { id: 1003, label: "Amma", has_centroid: true },
  { id: 1004, label: "Appa", has_centroid: true },
  { id: 1005, label: "Sibling", has_centroid: true },
  { id: 1006, label: "Friends", has_centroid: true },
];

const DEMO_SLOTS: FlatSlot[] = [
  { id: 201, slot_id_in_layout: "bride_closeup", label: "Bride Close-up", sheetOrder: 0 },
  { id: 202, slot_id_in_layout: "groom_portrait", label: "Groom Portrait", sheetOrder: 0 },
  { id: 203, slot_id_in_layout: "family_group_photo", label: "Family Group Photo", sheetOrder: 1 },
  { id: 204, slot_id_in_layout: "friends_candid", label: "Friends Candid", sheetOrder: 1 },
];

function UploadPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const albumId = searchParams.get("albumId");
  const isDemo = searchParams.get("demo") === "1";

  const [images, setImages] = useState<
    Array<{ id: number; status: string; preview_url?: string; filename?: string }>
  >([]);
  const [identities, setIdentities] = useState<Identity[]>([]);
  const [slots, setSlots] = useState<FlatSlot[]>([]);
  const [reqs, setReqs] = useState<AlbumSlotRequirementsState | null>(null);
  const [dumpPresence, setDumpPresence] = useState<Record<number, boolean>>({});
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({});
  const [autoFilling, setAutoFilling] = useState(false);
  const [savingRules, setSavingRules] = useState(false);
  const [error, setError] = useState("");
  const [matchWarning, setMatchWarning] = useState("");
  const [loadingMeta, setLoadingMeta] = useState(true);

  const loadImages = useCallback(async () => {
    if (!albumId) return;
    if (isDemo) return;
    try {
      const list = await listAlbumImages(Number(albumId));
      setImages(list);
    } catch {
      setImages([]);
    }
  }, [albumId, isDemo]);

  useEffect(() => {
    if (!albumId) {
      router.replace("/config");
      return;
    }
    const id = Number(albumId);
    setReqs(loadSlotRequirements(id));

    (async () => {
      setLoadingMeta(true);
      try {
        if (isDemo) {
          setIdentities(DEMO_IDENTITIES);
          setSlots(DEMO_SLOTS);
          return;
        }
        const [sheets, idents] = await Promise.all([
          listAlbumSheets(id).catch(() => []),
          listIdentities(id).catch(() => []),
        ]);
        const flat: FlatSlot[] = [];
        for (const sheet of sheets) {
          for (const slot of sheet.slots || []) {
            flat.push({
              id: slot.id,
              slot_id_in_layout: slot.slot_id_in_layout,
              label: humanizeSlotLabel(slot.slot_id_in_layout),
              sheetOrder: sheet.order,
            });
          }
        }
        setSlots(flat.length ? flat : DEMO_SLOTS);
        setIdentities(idents.length ? idents : DEMO_IDENTITIES);
      } finally {
        setLoadingMeta(false);
        await loadImages();
      }
    })();
  }, [albumId, router, isDemo, loadImages]);

  // When images arrive, default dump presence to true for registered faces (photographer can mark missing)
  useEffect(() => {
    if (images.length === 0 && !isDemo) {
      setDumpPresence({});
      return;
    }
    setDumpPresence((prev) => {
      const next = { ...prev };
      for (const ident of identities) {
        if (next[ident.id] === undefined) next[ident.id] = images.length > 0 || isDemo;
      }
      return next;
    });
  }, [images.length, identities, isDemo]);

  const presentIds = useMemo(() => {
    const set = new Set<number>();
    for (const [id, present] of Object.entries(dumpPresence)) {
      if (present) set.add(Number(id));
    }
    return set;
  }, [dumpPresence]);

  const matchStatuses = useMemo(() => {
    if (!reqs) return [];
    return evaluateSlotMatches(
      reqs,
      slots.map((s) => ({ id: s.id, label: s.label })),
      presentIds
    );
  }, [reqs, slots, presentIds]);

  const anyRequiredFailed = matchStatuses.some((m) => m.failed);
  const hasAnyRequired = matchStatuses.some(
    (m) => m.requiredOk.length + m.requiredMissing.length > 0
  );

  function persistReqs(next: AlbumSlotRequirementsState) {
    setReqs(next);
    saveSlotRequirements(next);
  }

  function cycleLevel(slotId: number, identityId: number) {
    if (!reqs) return;
    const cur = getSlotFaceLevel(reqs, slotId, identityId);
    const order: FaceRequirementLevel[] = ["off", "optional", "required"];
    const nextLevel = order[(order.indexOf(cur) + 1) % order.length]!;
    persistReqs(setSlotFaceLevel(reqs, slotId, identityId, nextLevel));
  }

  function setLevel(slotId: number, identityId: number, level: FaceRequirementLevel) {
    if (!reqs) return;
    persistReqs(setSlotFaceLevel(reqs, slotId, identityId, level));
  }

  async function syncRulesToApi() {
    if (!albumId || !reqs || isDemo) return;
    setSavingRules(true);
    setError("");
    try {
      for (const slot of slots) {
        // Skip seeded demo slot ids when talking to a live API
        if (slot.id >= 200 && slot.id < 300) continue;
        const required = Object.entries(reqs.slots[String(slot.id)]?.faces || {})
          .filter(([, v]) => v === "required")
          .map(([id]) => Number(id));
        const optional = Object.entries(reqs.slots[String(slot.id)]?.faces || {})
          .filter(([, v]) => v === "optional")
          .map(([id]) => Number(id));
        if (!required.length && !optional.length) continue;
        const existing = await getSlotRule(slot.id).catch(() => null);
        const payload = {
          must_include: required,
          logic_json: { optional_include: optional, source: "upload-slot-requirements" },
        };
        if (existing?.id) await updateSlotRule(existing.id, payload);
        else await createSlotRule({ slot_id: slot.id, ...payload });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save slot requirements to API");
    } finally {
      setSavingRules(false);
    }
  }

  async function handleFiles(files: FileList | null) {
    if (!albumId || !files?.length) return;
    setError("");
    setMatchWarning("");
    setUploading(true);
    const progress: Record<string, number> = {};
    try {
      if (isDemo) {
        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          const name = file.name || `image-${i}.jpg`;
          progress[name] = 0;
          setUploadProgress((p) => ({ ...p, [name]: 0 }));
          for (const pct of [35, 70, 100]) {
            await new Promise((r) => setTimeout(r, 120));
            progress[name] = pct;
            setUploadProgress((p) => ({ ...p, [name]: pct }));
          }
          setImages((prev) => [
            ...prev,
            { id: Date.now() + i, status: "uploaded", filename: name },
          ]);
        }
        return;
      }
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
    if (hasAnyRequired && anyRequiredFailed) {
      const failed = matchStatuses.filter((m) => m.failed);
      setMatchWarning(
        `Slot match failed for ${failed.map((f) => f.slotLabel).join(", ")} — required face(s) missing from uploads. Other slots still enforce their required people.`
      );
      return;
    }
    setMatchWarning("");
    setAutoFilling(true);
    try {
      await syncRulesToApi();
      if (isDemo) {
        router.push(`/dashboard`);
        return;
      }
      await triggerAutoFill(Number(albumId));
      router.push(`/dashboard`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Auto-fill failed");
    } finally {
      setAutoFilling(false);
    }
  }

  if (!albumId) return null;

  const identityById = useMemo(() => {
    const m = new Map<number, Identity>();
    for (const i of identities) m.set(i.id, i);
    return m;
  }, [identities]);

  return (
    <StudioShell
      footer={
        <div className="browse-dock">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-white/45">
              {images.length} photos
              {anyRequiredFailed ? " · required slot match failing" : ""}
            </p>
            <div className="flex flex-wrap gap-2">
              <Link
                href={`/faces?albumId=${albumId}${isDemo ? "&demo=1" : ""}`}
                className="rounded-sm border border-white/15 px-4 py-3 text-sm font-medium text-white/80"
              >
                Faces
              </Link>
              <Link
                href={`/editor?albumId=${albumId}${isDemo ? "&demo=1" : ""}`}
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
        <h1 className="font-display mt-2 text-3xl text-[var(--studio-paper)] sm:text-4xl">
          Upload photos
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-white/50 sm:text-base">
          Set who each template slot requires from registered faces, then upload the event dump.
          Detect faces · match PSD slot briefs · auto-fill gambits.
        </p>
        <div className="studio-flourish mt-5 max-w-sm" aria-hidden />
      </div>

      {error && (
        <div className="mx-4 mt-4 rounded-sm border border-red-500/30 bg-red-950/40 px-4 py-3 text-sm text-red-200 sm:mx-8">
          {error}
        </div>
      )}
      {matchWarning && (
        <div className="mx-4 mt-4 rounded-sm border border-amber-500/40 bg-amber-950/30 px-4 py-3 text-sm text-amber-100 sm:mx-8">
          {matchWarning}
        </div>
      )}

      <div className="mt-8 grid gap-8 px-4 pb-28 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.9fr)] sm:px-6 lg:px-8">
        <div className="space-y-8">
          {/* 1. Per-slot requirements from registry */}
          <section className="rounded-sm border border-[var(--studio-foil)]/25 bg-white/[0.03] p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-xl text-[var(--studio-foil)]">
                  Slot requirements
                </h2>
                <p className="mt-1 text-sm text-white/45">
                  Before upload — for each slot, pick registered faces as{" "}
                  <span className="text-[var(--studio-foil)]">required</span> or optional. A Family
                  Group slot only lists options for that slot.
                </p>
              </div>
              {!isDemo && (
                <button
                  type="button"
                  disabled={savingRules || !reqs}
                  onClick={syncRulesToApi}
                  className="studio-outline-btn rounded-sm px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.1em] disabled:opacity-40"
                >
                  {savingRules ? "Saving…" : "Save to template"}
                </button>
              )}
            </div>

            {loadingMeta || !reqs ? (
              <div className="browse-shimmer mt-4 h-24 rounded-sm" />
            ) : identities.length === 0 ? (
              <p className="mt-4 text-sm text-white/45">
                Register faces first.{" "}
                <Link
                  href={`/faces?albumId=${albumId}${isDemo ? "&demo=1" : ""}`}
                  className="text-[var(--studio-foil)] underline"
                >
                  Open Faces
                </Link>
              </p>
            ) : (
              <div className="mt-5 space-y-4">
                {slots.map((slot) => {
                  const group = isGroupSlot(slot.slot_id_in_layout);
                  return (
                    <div
                      key={slot.id}
                      className="rounded-sm border border-white/10 bg-black/20 p-4"
                    >
                      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="font-heading text-base font-bold text-[var(--studio-paper)]">
                          {slot.label}
                        </h3>
                        <span className="text-[10px] uppercase tracking-wider text-white/35">
                          {group ? "Group slot · multi-select from registry" : "Slot · registry only"}
                        </span>
                      </div>
                      <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/40">
                        Registered faces for this slot
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {identities.map((ident) => {
                          const level = getSlotFaceLevel(reqs, slot.id, ident.id);
                          return (
                            <div
                              key={`${slot.id}-${ident.id}`}
                              className="flex items-center gap-1 rounded-full bg-white/[0.04] p-1 ring-1 ring-white/10"
                            >
                              <button
                                type="button"
                                onClick={() => cycleLevel(slot.id, ident.id)}
                                className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                                  level === "required"
                                    ? "bg-[var(--studio-foil)] text-[#100e0c]"
                                    : level === "optional"
                                      ? "bg-white/15 text-white"
                                      : "text-white/55 hover:text-white"
                                }`}
                                title="Click to cycle Off → Optional → Required"
                              >
                                {ident.label}
                              </button>
                              <div className="flex pr-1">
                                <button
                                  type="button"
                                  onClick={() => setLevel(slot.id, ident.id, "required")}
                                  className={`rounded-l-sm px-1.5 py-1 text-[9px] font-bold uppercase ${
                                    level === "required"
                                      ? "bg-[var(--studio-foil)] text-[#100e0c]"
                                      : "text-white/35 hover:text-white"
                                  }`}
                                >
                                  Req
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setLevel(slot.id, ident.id, "optional")}
                                  className={`px-1.5 py-1 text-[9px] font-bold uppercase ${
                                    level === "optional"
                                      ? "bg-white/20 text-white"
                                      : "text-white/35 hover:text-white"
                                  }`}
                                >
                                  Opt
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setLevel(slot.id, ident.id, "off")}
                                  className={`rounded-r-sm px-1.5 py-1 text-[9px] font-bold uppercase ${
                                    level === "off"
                                      ? "bg-white/10 text-white/70"
                                      : "text-white/35 hover:text-white"
                                  }`}
                                >
                                  Off
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* 2. Upload dump */}
          <section>
            <h2 className="font-display text-xl text-[var(--studio-paper)]">Event photo dump</h2>
            <p className="mt-1 text-sm text-white/45">
              Upload after slot requirements are set. Missing required people fail that slot&apos;s
              match only.
            </p>
            <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-sm border border-dashed border-[var(--studio-foil)]/35 bg-white/[0.03] px-4 py-14 transition hover:border-[var(--studio-foil)]/60 hover:bg-white/[0.05]">
              <span className="text-3xl text-[var(--studio-foil)]" aria-hidden>
                ☁
              </span>
              <span className="mt-2 font-heading text-lg font-bold text-[var(--studio-paper)]">
                {uploading ? "Uploading…" : "Drag and drop JPG RAW wedding photos"}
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
              <div className="mt-6">
                <h3 className="font-heading text-base font-bold text-[var(--studio-paper)]">
                  In the dump ({images.length})
                </h3>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                  {images.slice(0, 20).map((img) => (
                    <div
                      key={img.id}
                      className="rounded-sm border border-white/10 bg-white/[0.04] px-2 py-3 text-xs text-white/60"
                    >
                      <p className="truncate font-medium text-white/80">{img.filename || img.id}</p>
                      <p className="mt-1 text-[10px] uppercase tracking-wide text-white/35">
                        {img.status}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right: face detect + slot match */}
        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-sm border border-white/10 bg-white/[0.03] p-4">
            <h2 className="font-heading text-sm font-bold text-[var(--studio-paper)]">Face detect</h2>
            <p className="mt-1 text-xs text-white/40">
              Mark who appears in the uploaded dump. Required faces marked missing fail that slot.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {identities.map((ident) => {
                const present = !!dumpPresence[ident.id];
                return (
                  <button
                    key={ident.id}
                    type="button"
                    onClick={() =>
                      setDumpPresence((p) => ({ ...p, [ident.id]: !p[ident.id] }))
                    }
                    className={`rounded-sm px-3 py-2 text-xs font-medium ring-1 transition ${
                      present
                        ? "bg-[var(--studio-foil)]/20 text-[var(--studio-foil)] ring-[var(--studio-foil)]/50"
                        : "text-white/45 ring-white/15 line-through"
                    }`}
                  >
                    {ident.label}
                    <span className="ml-1 text-[9px] uppercase opacity-70">
                      {present ? "in dump" : "missing"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-sm border border-white/10 bg-white/[0.03] p-4">
            <h2 className="font-heading text-sm font-bold text-[var(--studio-paper)]">Slot match</h2>
            <p className="mt-1 text-xs text-white/40">
              Per-slot enforcement — one missing required person fails that slot; others still apply.
            </p>
            <ul className="mt-4 space-y-3">
              {matchStatuses.map((m) => {
                const totalReq = m.requiredOk.length + m.requiredMissing.length;
                const pct =
                  totalReq === 0
                    ? m.optionalOk.length + m.optionalMissing.length === 0
                      ? 0
                      : Math.round(
                          (m.optionalOk.length /
                            (m.optionalOk.length + m.optionalMissing.length)) *
                            100
                        )
                    : Math.round((m.requiredOk.length / totalReq) * 100);
                return (
                  <li key={m.slotId}>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-white/80">{m.slotLabel}</span>
                      <span
                        className={
                          m.failed
                            ? "font-semibold text-amber-300"
                            : "text-[var(--studio-foil)]"
                        }
                      >
                        {m.failed ? "Fail" : totalReq || m.optionalOk.length ? `${pct}%` : "—"}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div
                        className={`h-full ${m.failed ? "bg-amber-400" : "bg-[var(--studio-foil)]"}`}
                        style={{ width: `${m.failed ? Math.max(pct, 8) : pct}%` }}
                      />
                    </div>
                    {(m.requiredMissing.length > 0 || m.optionalMissing.length > 0) && (
                      <p className="mt-1 text-[10px] text-white/40">
                        {m.requiredMissing.length > 0 && (
                          <span className="text-amber-200/90">
                            Required missing:{" "}
                            {m.requiredMissing
                              .map((id) => identityById.get(id)?.label || id)
                              .join(", ")}
                            .{" "}
                          </span>
                        )}
                        {m.optionalMissing.length > 0 && (
                          <span>
                            Optional missing:{" "}
                            {m.optionalMissing
                              .map((id) => identityById.get(id)?.label || id)
                              .join(", ")}
                            .
                          </span>
                        )}
                      </p>
                    )}
                  </li>
                );
              })}
              {matchStatuses.length === 0 && (
                <li className="text-xs text-white/40">Set slot requirements to see match status.</li>
              )}
            </ul>
          </div>
        </aside>
      </div>
    </StudioShell>
  );
}

export default function UploadPage() {
  return (
    <Suspense fallback={null}>
      <UploadPageContent />
    </Suspense>
  );
}

"use client";

import { useState, useEffect, useMemo, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  getAlbum,
  getAvailableTemplates,
  selectTemplate,
  updateAlbum,
  type AvailableTemplate,
  type AvailableTemplateFilters,
  type StyleFamilyFilter,
} from "@/lib/api";
import { StudioShell } from "@/components/browse/StudioShell";
import { PosterRail } from "@/components/browse/PosterRail";
import { PosterCard } from "@/components/browse/PosterCard";
import { FilterChips } from "@/components/browse/FilterChips";
import { useScrollReveal } from "@/components/browse/useScrollReveal";

const STYLE_FAMILIES: Array<{
  value: StyleFamilyFilter;
  label: string;
  tagline: string;
  description: string;
}> = [
  {
    value: "traditional",
    label: "Traditional",
    tagline: "Traditional",
    description:
      "Timeless composition. Classic storytelling. Perfectly structured albums with heritage and elegance.",
  },
  {
    value: "candid",
    label: "Candid",
    tagline: "Candid",
    description:
      "Natural moments. Real emotions. Candid storytelling captured with authenticity and soul.",
  },
  {
    value: "both",
    label: "Traditional + Candid",
    tagline: "Combined",
    description:
      "One album, both expressions — ceremonial structure and candid moments together.",
  },
];

function parseLookParam(raw: string | null): StyleFamilyFilter | null {
  const v = (raw || "").toLowerCase();
  if (v === "traditional" || v === "candid" || v === "both") return v;
  if (v === "combined" || v === "traditional_candid" || v === "traditional+candid") return "both";
  return null;
}

/** Page sizes depend on orientation — Orientation is chosen first. */
const SHEET_SIZES_BY_ORIENTATION: Record<
  "PORTRAIT" | "LANDSCAPE",
  Array<{ value: string; label: string }>
> = {
  PORTRAIT: [
    { value: "15x28", label: "15×28" },
    { value: "8x10", label: "8×10" },
    { value: "10x15", label: "10×15" },
    { value: "12x18", label: "12×18" },
    { value: "12x12", label: "12×12" },
  ],
  LANDSCAPE: [
    { value: "16x12", label: "16×12" },
    { value: "12x36", label: "12×36" },
    { value: "10x8", label: "10×8" },
    { value: "18x12", label: "18×12" },
    { value: "12x12", label: "12×12" },
  ],
};

const DPI_OPTIONS = [
  { value: 300, label: "300 dpi" },
  { value: 150, label: "150 dpi" },
  { value: 600, label: "600 dpi" },
];

const BIT_OPTIONS = [
  { value: 8, label: "8-bit" },
  { value: 16, label: "16-bit" },
  { value: 32, label: "32-bit" },
];

const ORIENTATION_OPTIONS = [
  { value: "PORTRAIT", label: "Portrait" },
  { value: "LANDSCAPE", label: "Landscape" },
];

function normalizeSize(s: string | undefined | null): string {
  return (s || "").toLowerCase().replace(/×/g, "x").replace(/\s+/g, "");
}

function normalizeOrientation(o: string | undefined | null): "LANDSCAPE" | "PORTRAIT" {
  const v = (o || "").toUpperCase();
  return v === "PORTRAIT" ? "PORTRAIT" : "LANDSCAPE";
}

function defaultSizeForOrientation(orientation: "PORTRAIT" | "LANDSCAPE"): string {
  return SHEET_SIZES_BY_ORIENTATION[orientation][0]!.value;
}

function sizeAllowedForOrientation(
  size: string,
  orientation: "PORTRAIT" | "LANDSCAPE"
): boolean {
  const n = normalizeSize(size);
  return SHEET_SIZES_BY_ORIENTATION[orientation].some((o) => o.value === n);
}

const DEMO_GAMBITS: AvailableTemplate[] = [
  { id: "demo-c-1", orientation: "LANDSCAPE", min_sheets: 12, max_sheets: 40, version: "1", style_family: "candid", style_tags: ["candid"], sheet_size: "16x12", resolution_dpi: 300, bit_depth: 16 },
  { id: "demo-c-2", orientation: "LANDSCAPE", min_sheets: 10, max_sheets: 36, version: "1", style_family: "candid", style_tags: ["candid"], sheet_size: "12x36", resolution_dpi: 300, bit_depth: 16 },
  { id: "demo-c-3", orientation: "PORTRAIT", min_sheets: 16, max_sheets: 48, version: "1", style_family: "candid", style_tags: ["candid"], sheet_size: "15x28", resolution_dpi: 300, bit_depth: 16 },
  { id: "demo-c-4", orientation: "PORTRAIT", min_sheets: 14, max_sheets: 40, version: "1", style_family: "candid", style_tags: ["candid"], sheet_size: "8x10", resolution_dpi: 300, bit_depth: 16 },
  { id: "demo-t-1", orientation: "LANDSCAPE", min_sheets: 20, max_sheets: 60, version: "1", style_family: "traditional", style_tags: ["traditional"], sheet_size: "16x12", resolution_dpi: 300, bit_depth: 16 },
  { id: "demo-t-2", orientation: "LANDSCAPE", min_sheets: 18, max_sheets: 50, version: "1", style_family: "traditional", style_tags: ["traditional"], sheet_size: "10x8", resolution_dpi: 300, bit_depth: 16 },
  { id: "demo-t-3", orientation: "PORTRAIT", min_sheets: 24, max_sheets: 72, version: "1", style_family: "traditional", style_tags: ["traditional"], sheet_size: "15x28", resolution_dpi: 300, bit_depth: 16 },
  { id: "demo-t-4", orientation: "PORTRAIT", min_sheets: 22, max_sheets: 64, version: "1", style_family: "traditional", style_tags: ["traditional"], sheet_size: "12x18", resolution_dpi: 300, bit_depth: 16 },
];

function templateFamilyKey(t: AvailableTemplate): "traditional" | "candid" | "other" {
  const fam = (t.style_family || "").toLowerCase();
  if (fam === "traditional" || fam === "candid") return fam;
  const tags = (t.style_tags || []).map((x) => (x || "").toLowerCase());
  if (tags.some((v) => v === "traditional" || v.includes("traditional"))) return "traditional";
  if (tags.some((v) => v === "candid" || v.includes("candid"))) return "candid";
  if (fam === "both" || (fam.includes("traditional") && fam.includes("candid"))) return "traditional";
  return "other";
}

function matchesStyleFamily(t: AvailableTemplate, family: StyleFamilyFilter): boolean {
  if (family === "both") {
    const key = templateFamilyKey(t);
    return key === "traditional" || key === "candid";
  }
  const needle = family.toLowerCase();
  if (t.style_family) {
    const fam = t.style_family.toLowerCase();
    if (fam === needle) return true;
    if (fam === "both") return true;
  }
  const tags = t.style_tags || [];
  if (tags.length === 0) return false;
  return tags.some((tag) => {
    const v = (tag || "").toLowerCase();
    return v === needle || v.startsWith(needle) || v.includes(needle);
  });
}

function matchesOrientation(t: AvailableTemplate, orientation: "LANDSCAPE" | "PORTRAIT"): boolean {
  return normalizeOrientation(t.orientation) === orientation;
}

function TemplatesPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const albumId = searchParams.get("albumId");
  const isDemo = searchParams.get("demo") === "1";
  const lookFromQuery = parseLookParam(searchParams.get("look"));
  const orientationFromQuery = searchParams.get("orientation")
    ? normalizeOrientation(searchParams.get("orientation"))
    : null;
  const sizeFromQuery = searchParams.get("size") || searchParams.get("sheet_size");
  const railsRef = useScrollReveal<HTMLDivElement>();

  const initialOrientation = orientationFromQuery || "PORTRAIT";
  const initialSize =
    sizeFromQuery && sizeAllowedForOrientation(sizeFromQuery, initialOrientation)
      ? normalizeSize(sizeFromQuery)
      : defaultSizeForOrientation(initialOrientation);

  const initialDemoTemplates = isDemo
    ? DEMO_GAMBITS.filter(
        (t) =>
          t.style_family === "candid" &&
          matchesOrientation(t, initialOrientation) &&
          normalizeSize(t.sheet_size) === initialSize
      )
    : [];

  const [styleFamily, setStyleFamily] = useState<StyleFamilyFilter | null>(
    lookFromQuery || (isDemo ? "candid" : null)
  );
  const [orientation, setOrientation] = useState<"LANDSCAPE" | "PORTRAIT">(initialOrientation);
  const [sheetSize, setSheetSize] = useState(initialSize);
  const [resolutionDpi, setResolutionDpi] = useState(300);
  const [bitDepth, setBitDepth] = useState(16);
  const [albumReady, setAlbumReady] = useState(isDemo);
  const [templates, setTemplates] = useState<AvailableTemplate[]>(initialDemoTemplates);
  const [selectedId, setSelectedId] = useState<string | null>(
    isDemo ? initialDemoTemplates[0]?.id ?? null : null
  );
  const sizeOptions = SHEET_SIZES_BY_ORIENTATION[orientation];
  const [loading, setLoading] = useState(false);
  const [loadingAlbum, setLoadingAlbum] = useState(!isDemo);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!albumId) {
      const t = setTimeout(() => router.replace("/config"), 50);
      return () => clearTimeout(t);
    }
    if (isDemo) {
      setLoadingAlbum(false);
      setAlbumReady(true);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const album = await getAlbum(Number(albumId));
        if (cancelled) return;
        // Orientation first, then clamp page size to that orientation's catalog
        const nextOrientation = orientationFromQuery
          ? orientationFromQuery
          : album.orientation
            ? normalizeOrientation(album.orientation)
            : initialOrientation;
        setOrientation(nextOrientation);
        const rawSize = sizeFromQuery || album.album_size;
        const nextSize =
          rawSize && sizeAllowedForOrientation(rawSize, nextOrientation)
            ? normalizeSize(rawSize)
            : defaultSizeForOrientation(nextOrientation);
        setSheetSize(nextSize);
        if (album.bit_depth) setBitDepth(Number(album.bit_depth) || 16);
        setAlbumReady(true);
      } catch {
        if (!cancelled) setAlbumReady(true);
      } finally {
        if (!cancelled) setLoadingAlbum(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [albumId, router, isDemo, orientationFromQuery, sizeFromQuery, initialOrientation]);

  // Keep URL query order: orientation first, then size (plus look/demo/albumId)
  useEffect(() => {
    if (!albumId || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    params.set("albumId", albumId);
    // Stable filter order in the query string
    params.delete("orientation");
    params.delete("size");
    params.delete("sheet_size");
    params.set("orientation", orientation);
    params.set("size", sheetSize);
    if (styleFamily) params.set("look", styleFamily);
    if (isDemo) params.set("demo", "1");
    const qs = params.toString();
    const next = `${window.location.pathname}?${qs}`;
    if (next !== `${window.location.pathname}${window.location.search}`) {
      router.replace(next, { scroll: false });
    }
  }, [albumId, orientation, sheetSize, styleFamily, isDemo, router]);

  function handleOrientationChange(next: "PORTRAIT" | "LANDSCAPE") {
    setOrientation(next);
    setSheetSize((prev) =>
      sizeAllowedForOrientation(prev, next) ? normalizeSize(prev) : defaultSizeForOrientation(next)
    );
  }

  const filters: AvailableTemplateFilters | null = useMemo(() => {
    if (!styleFamily) return null;
    return {
      style_family: styleFamily,
      // API / state: orientation drives available sizes
      orientation,
      sheet_size: sheetSize,
      resolution_dpi: resolutionDpi,
      bit_depth: bitDepth,
      color_mode: "RGB",
    };
  }, [styleFamily, orientation, sheetSize, resolutionDpi, bitDepth]);

  useEffect(() => {
    if (!albumId || !filters || !albumReady) return;
    if (isDemo) {
      const demo = DEMO_GAMBITS.filter(
        (t) =>
          matchesStyleFamily(t, filters.style_family!) &&
          matchesOrientation(t, filters.orientation!)
      ).map((t) => ({
        ...t,
        sheet_size: filters.sheet_size,
        resolution_dpi: filters.resolution_dpi,
        bit_depth: filters.bit_depth,
        orientation: filters.orientation!,
      }));
      setTemplates(demo);
      setSelectedId(demo[0]?.id ?? null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError("");
    setSelectedId(null);
    (async () => {
      try {
        try {
          await updateAlbum(Number(albumId), { album_size: filters.sheet_size });
        } catch {
          /* non-fatal */
        }
        const list = await getAvailableTemplates(Number(albumId), filters);
        if (cancelled) return;
        // Client refine: style + orientation (backends may ignore unknown params)
        const byStyle = list.filter((t) => matchesStyleFamily(t, filters.style_family!));
        const byOrientation = byStyle.filter((t) =>
          matchesOrientation(t, filters.orientation!)
        );
        const refined =
          byOrientation.length > 0
            ? byOrientation
            : byStyle.length > 0
              ? byStyle
              : list;
        // If API ignored orientation and returned mixed, keep client-filtered set when any match
        const oriented =
          byOrientation.length > 0
            ? byOrientation
            : refined.filter((t) => matchesOrientation(t, filters.orientation!));
        const finalList = oriented.length > 0 ? oriented : refined;
        setTemplates(finalList);
        if (finalList.length === 1) setSelectedId(finalList[0].id);
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Could not load spreads");
          setTemplates(
            DEMO_GAMBITS.filter(
              (t) =>
                matchesStyleFamily(t, filters.style_family!) &&
                matchesOrientation(t, filters.orientation!)
            )
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [albumId, filters, albumReady, isDemo]);

  async function handleConfirm() {
    if (!albumId || !selectedId) return;
    if (isDemo || selectedId.startsWith("demo-")) {
      router.push(`/background?albumId=${albumId}&demo=1`);
      return;
    }
    setSaving(true);
    try {
      await selectTemplate(Number(albumId), selectedId);
      router.push(`/background?albumId=${albumId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to continue");
    } finally {
      setSaving(false);
    }
  }

  if (!albumId) return null;

  const familyMeta = STYLE_FAMILIES.find((s) => s.value === styleFamily);

  if (loadingAlbum) {
    return (
      <StudioShell>
        <div className="px-4 pt-16 sm:px-8">
          <div className="browse-shimmer h-10 w-64 rounded-sm" />
        </div>
      </StudioShell>
    );
  }

  return (
    <StudioShell
      footer={
        styleFamily ? (
          <div className="browse-dock !pl-4 lg:!pl-8">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-white/45">
                {familyMeta?.label} · {orientation === "PORTRAIT" ? "Portrait" : "Landscape"} →{" "}
                {sheetSize.replace("x", "×")} · {resolutionDpi} dpi · {bitDepth}-bit
              </p>
              <button
                type="button"
                disabled={!selectedId || saving}
                onClick={handleConfirm}
                className="cursor-pointer rounded-sm bg-[var(--studio-foil)] px-6 py-3 text-xs font-semibold uppercase tracking-[0.1em] text-[#100e0c] disabled:opacity-40"
              >
                {saving ? "Opening…" : "Use this look"}
              </button>
            </div>
          </div>
        ) : null
      }
    >
      <section className="browse-rise mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-white/45">
          Album generation
        </p>
        <h1 className="font-display mt-3 text-4xl text-[var(--studio-foil)] sm:text-5xl">
          Choose your album style
        </h1>
        <p className="mt-2 max-w-xl text-sm text-white/50 sm:text-base">
          Three paths — Traditional, Candid, or both combined.
        </p>
        <div className="studio-flourish mt-5 max-w-sm" aria-hidden />

        <div className="mt-8 grid gap-4 md:grid-cols-3 md:gap-5">
          {STYLE_FAMILIES.map((s) => {
            const selected = styleFamily === s.value;
            return (
              <button
                key={s.value}
                type="button"
                onClick={() => setStyleFamily(s.value)}
                className={`genre-world relative min-h-[220px] cursor-pointer overflow-hidden rounded-sm text-left md:min-h-[280px] ${
                  selected ? "is-selected" : ""
                }`}
              >
                <div
                  className={`absolute inset-0 bg-gradient-to-br ${
                    s.value === "traditional"
                      ? "from-[#3a3018] via-[#1c1610] to-[#0a0806]"
                      : s.value === "candid"
                        ? "from-[#2a2224] via-[#181218] to-[#0a080a]"
                        : "from-[#3a3018] via-[#241820] to-[#0a080a]"
                  }`}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                <div className="relative flex h-full flex-col justify-end p-5 sm:p-7">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--studio-foil)]">
                    {s.label}
                  </p>
                  <p className="font-display mt-2 text-2xl text-[var(--studio-paper)] sm:text-3xl">{s.tagline}</p>
                  <p className="mt-2 max-w-sm text-sm text-white/55">{s.description}</p>
                  <span className="studio-outline-btn mt-5 inline-flex w-fit rounded-sm px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.12em]">
                    Choose {s.label} →
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {styleFamily && (
        <div ref={railsRef} className="browse-reveal mt-10 space-y-8 pb-28">
          <div className="border-y border-[var(--studio-foil)]/15 bg-white/[0.02] px-4 py-4 sm:px-6 lg:px-8">
            <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/35">
              Orientation first · then page size · dpi · bit
            </p>
            <div className="flex flex-wrap gap-6 sm:gap-10">
              <FilterChips
                label="Orientation"
                options={ORIENTATION_OPTIONS}
                value={orientation}
                onChange={(v) => handleOrientationChange(normalizeOrientation(String(v)))}
              />
              <FilterChips
                label="Page size"
                options={sizeOptions}
                value={sheetSize}
                onChange={(v) => setSheetSize(normalizeSize(String(v)))}
              />
              <FilterChips label="DPI" options={DPI_OPTIONS} value={resolutionDpi} onChange={(v) => setResolutionDpi(Number(v))} />
              <FilterChips label="Bit" options={BIT_OPTIONS} value={bitDepth} onChange={(v) => setBitDepth(Number(v))} />
            </div>
          </div>

          {error && (
            <p className="mx-4 text-sm text-amber-200/90 sm:mx-8">{error} — showing sample spreads.</p>
          )}

          {loading ? (
            <div className="px-4 sm:px-8">
              <div className="browse-shimmer h-40 w-full max-w-xl rounded-sm" />
            </div>
          ) : (
            <PosterRail
              title={`${familyMeta?.label} Gambit sheets`}
              subtitle={`${templates.length} print spreads · light table`}
            >
              {templates.map((t, i) => (
                <PosterCard
                  key={t.id}
                  title={`${t.style_family === "traditional" || t.style_family === "candid" ? t.style_family[0]!.toUpperCase() + t.style_family.slice(1) : familyMeta?.label} ${String(i + 1).padStart(2, "0")}`}
                  meta={`${t.min_sheets}–${t.max_sheets} sheets · ${sheetSize.replace("x", "×")} · ${normalizeOrientation(t.orientation) === "PORTRAIT" ? "Portrait" : "Landscape"}`}
                  tone={
                    styleFamily === "traditional" || templateFamilyKey(t) === "traditional"
                      ? "gold"
                      : styleFamily === "both"
                        ? "ember"
                        : "rose"
                  }
                  selected={selectedId === t.id}
                  previewImageUrl={t.preview_image_url}
                  previewFrames={t.preview_frames}
                  previewSpriteUrl={t.preview_sprite_url}
                  previewFrameCount={t.preview_frame_count}
                  onClick={() => setSelectedId(t.id)}
                />
              ))}
            </PosterRail>
          )}
        </div>
      )}
    </StudioShell>
  );
}

export default function TemplatesPage() {
  return (
    <Suspense fallback={null}>
      <TemplatesPageContent />
    </Suspense>
  );
}

"use client";

import { useState, useEffect, useMemo, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  getAlbum,
  getAvailableTemplates,
  selectTemplate,
  updateAlbum,
  type AvailableTemplate,
  type AvailableTemplateFilters,
} from "@/lib/api";
import { BrowseShell } from "@/components/browse/BrowseShell";
import { PosterRail } from "@/components/browse/PosterRail";
import { PosterCard } from "@/components/browse/PosterCard";
import { FilterChips } from "@/components/browse/FilterChips";
import { useScrollReveal } from "@/components/browse/useScrollReveal";

const STYLE_FAMILIES = [
  {
    value: "traditional" as const,
    label: "Traditional",
    description: "Ceremonial gold, mandap drama, velvet story spreads",
    tone: "gold" as const,
  },
  {
    value: "candid" as const,
    label: "Candid",
    description: "Lifestyle light, soft pastels, modern playful spreads",
    tone: "rose" as const,
  },
];

const SHEET_SIZE_OPTIONS = [
  { value: "15x28", label: "15×28" },
  { value: "12x36", label: "12×36" },
  { value: "16x12", label: "16×12" },
  { value: "12x12", label: "12×12" },
  { value: "10x8", label: "10×8" },
  { value: "8x10", label: "8×10" },
];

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

const DEMO_GAMBITS: AvailableTemplate[] = [
  {
    id: "demo-candor-01",
    orientation: "LANDSCAPE",
    min_sheets: 12,
    max_sheets: 40,
    version: "1",
    style_family: "candid",
    style_tags: ["candid"],
    sheet_size: "15x28",
    resolution_dpi: 300,
    bit_depth: 16,
  },
  {
    id: "demo-candor-02",
    orientation: "LANDSCAPE",
    min_sheets: 10,
    max_sheets: 36,
    version: "1",
    style_family: "candid",
    style_tags: ["candid"],
    sheet_size: "15x28",
    resolution_dpi: 300,
    bit_depth: 16,
  },
  {
    id: "demo-candor-03",
    orientation: "LANDSCAPE",
    min_sheets: 16,
    max_sheets: 48,
    version: "1",
    style_family: "candid",
    style_tags: ["candid"],
    sheet_size: "15x28",
    resolution_dpi: 300,
    bit_depth: 16,
  },
  {
    id: "demo-trad-01",
    orientation: "LANDSCAPE",
    min_sheets: 20,
    max_sheets: 60,
    version: "1",
    style_family: "traditional",
    style_tags: ["traditional"],
    sheet_size: "15x28",
    resolution_dpi: 300,
    bit_depth: 16,
  },
  {
    id: "demo-trad-02",
    orientation: "LANDSCAPE",
    min_sheets: 18,
    max_sheets: 50,
    version: "1",
    style_family: "traditional",
    style_tags: ["traditional"],
    sheet_size: "15x28",
    resolution_dpi: 300,
    bit_depth: 16,
  },
  {
    id: "demo-trad-03",
    orientation: "LANDSCAPE",
    min_sheets: 24,
    max_sheets: 72,
    version: "1",
    style_family: "traditional",
    style_tags: ["traditional"],
    sheet_size: "15x28",
    resolution_dpi: 300,
    bit_depth: 16,
  },
];

function normalizeSize(s: string | undefined | null): string {
  return (s || "").toLowerCase().replace(/×/g, "x").replace(/\s+/g, "");
}

function matchesStyleFamily(t: AvailableTemplate, family: string): boolean {
  const needle = family.toLowerCase();
  if (t.style_family) return t.style_family.toLowerCase() === needle;
  const tags = t.style_tags || [];
  if (tags.length === 0) return needle === "candid";
  return tags.some((tag) => {
    const v = (tag || "").toLowerCase();
    return v === needle || v.startsWith(needle) || v.includes(needle);
  });
}

function TemplatesPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const albumId = searchParams.get("albumId");
  const isDemo = searchParams.get("demo") === "1";
  const railsRef = useScrollReveal<HTMLDivElement>();

  const [styleFamily, setStyleFamily] = useState<"traditional" | "candid" | null>(
    isDemo ? "candid" : null
  );
  const [sheetSize, setSheetSize] = useState("15x28");
  const [resolutionDpi, setResolutionDpi] = useState(300);
  const [bitDepth, setBitDepth] = useState(16);
  const [albumReady, setAlbumReady] = useState(isDemo);
  const [templates, setTemplates] = useState<AvailableTemplate[]>(
    isDemo ? DEMO_GAMBITS.filter((t) => t.style_family === "candid") : []
  );
  const [selectedId, setSelectedId] = useState<string | null>(isDemo ? "demo-candor-01" : null);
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
        if (album.album_size) setSheetSize(normalizeSize(album.album_size) || album.album_size);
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
  }, [albumId, router, isDemo]);

  const filters: AvailableTemplateFilters | null = useMemo(() => {
    if (!styleFamily) return null;
    return {
      style_family: styleFamily,
      sheet_size: sheetSize,
      resolution_dpi: resolutionDpi,
      bit_depth: bitDepth,
      color_mode: "RGB",
    };
  }, [styleFamily, sheetSize, resolutionDpi, bitDepth]);

  useEffect(() => {
    if (!albumId || !filters || !albumReady) return;
    if (isDemo) {
      setTemplates(
        DEMO_GAMBITS.filter((t) => matchesStyleFamily(t, filters.style_family!)).map((t) => ({
          ...t,
          sheet_size: filters.sheet_size,
          resolution_dpi: filters.resolution_dpi,
          bit_depth: filters.bit_depth,
        }))
      );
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
        const refined = list.filter((t) => matchesStyleFamily(t, filters.style_family!));
        setTemplates(refined.length ? refined : list);
        if (refined.length === 1) setSelectedId(refined[0].id);
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Could not load spreads");
          setTemplates(
            DEMO_GAMBITS.filter((t) => matchesStyleFamily(t, filters.style_family!))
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
    setError("");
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

  const featured = templates.find((t) => t.id === selectedId) || templates[0];
  const familyMeta = STYLE_FAMILIES.find((s) => s.value === styleFamily);

  if (loadingAlbum) {
    return (
      <BrowseShell>
        <div className="px-4 pt-16 sm:px-8">
          <div className="browse-shimmer h-10 w-64 rounded-sm" />
          <div className="browse-shimmer mt-4 h-5 w-96 max-w-full rounded-sm" />
        </div>
      </BrowseShell>
    );
  }

  return (
    <BrowseShell
      variant="app"
      footer={
        styleFamily ? (
          <div className="browse-dock">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-white/50">
                {featured ? (
                  <>
                    <span className="font-medium text-white">
                      {familyMeta?.label} · {sheetSize.replace("x", "×")}
                    </span>
                    <span className="mx-2 text-white/25">·</span>
                    {resolutionDpi} dpi · {bitDepth}-bit
                  </>
                ) : (
                  "Select a Gambit sheet"
                )}
              </p>
              <button
                type="button"
                disabled={!selectedId || saving}
                onClick={handleConfirm}
                className="cursor-pointer rounded-sm bg-[var(--studio-foil)] px-6 py-3 text-sm font-semibold text-[#100e0c] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {saving ? "Opening…" : "Use this look"}
              </button>
            </div>
          </div>
        ) : null
      }
    >
      {/* Hero: Traditional | Candid worlds */}
      <section className="browse-rise relative mb-8 px-4 pt-4 sm:mb-10 sm:px-8 sm:pt-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--studio-foil)]">
          Step 2 · Studio look
        </p>
        <h1 className="font-heading mt-3 text-3xl font-extrabold leading-[1.05] tracking-tight text-[var(--studio-paper)] sm:text-5xl md:text-6xl">
          Traditional or Candid
        </h1>
        <p className="mt-3 max-w-xl text-base text-white/55 sm:text-lg">
          Two craft directions for the same event — then pick Gambit sheets on the light table.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 sm:gap-5">
          {STYLE_FAMILIES.map((s) => {
            const selected = styleFamily === s.value;
            return (
              <button
                key={s.value}
                type="button"
                onClick={() => setStyleFamily(s.value)}
                className={`genre-world relative min-h-[180px] cursor-pointer overflow-hidden rounded-sm text-left sm:min-h-[240px] lg:min-h-[280px] ${
                  selected ? "is-selected" : ""
                }`}
              >
                <div
                  className={`absolute inset-0 bg-gradient-to-br ${
                    s.value === "traditional"
                      ? "from-[#4a3818] via-[#1c1610] to-[#0a0806]"
                      : "from-[#3a2228] via-[#181218] to-[#0a080a]"
                  }`}
                />
                <div className="browse-hero-media absolute inset-0 opacity-30">
                  <div
                    className={`absolute -right-10 top-0 h-56 w-56 rounded-full blur-3xl ${
                      s.value === "traditional" ? "bg-[var(--browse-ember)]/40" : "bg-[var(--browse-rose)]/35"
                    }`}
                  />
                </div>
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                <div className="relative flex h-full flex-col justify-end p-5 sm:p-7">
                  <p className="font-heading text-3xl font-extrabold text-white sm:text-4xl">{s.label}</p>
                  <p className="mt-2 max-w-sm text-sm text-white/60 sm:text-base">{s.description}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {styleFamily && (
        <div ref={railsRef} className="browse-reveal space-y-8 pb-28">
          {/* Sleek secondary filters */}
          <div className="flex flex-wrap gap-6 border-y border-white/8 bg-white/[0.02] px-4 py-4 sm:gap-10 sm:px-8">
            <FilterChips
              label="Size"
              options={SHEET_SIZE_OPTIONS}
              value={sheetSize}
              onChange={(v) => setSheetSize(String(v))}
            />
            <FilterChips
              label="DPI"
              options={DPI_OPTIONS}
              value={resolutionDpi}
              onChange={(v) => setResolutionDpi(Number(v))}
            />
            <FilterChips
              label="Bit"
              options={BIT_OPTIONS}
              value={bitDepth}
              onChange={(v) => setBitDepth(Number(v))}
            />
          </div>

          {error && (
            <div className="mx-4 rounded-sm border border-amber-500/25 bg-amber-950/30 px-4 py-3 text-sm text-amber-100 sm:mx-8">
              {error} — showing sample spreads so you can keep browsing.
            </div>
          )}

          {/* Featured hero poster */}
          {featured && (
            <section className="relative mx-4 overflow-hidden rounded-sm sm:mx-8">
              <div
                className={`relative min-h-[240px] bg-gradient-to-br sm:min-h-[320px] ${
                  styleFamily === "traditional"
                    ? "from-[#3a3018] via-[#14120e] to-[#07080b]"
                    : "from-[#3a2228] via-[#141018] to-[#07080b]"
                }`}
              >
                <div className="browse-hero-media absolute inset-0 opacity-40">
                  <div
                    className={`absolute left-1/3 top-0 h-72 w-72 -translate-x-1/2 rounded-full blur-3xl ${
                      styleFamily === "traditional"
                        ? "bg-[var(--browse-ember)]/30"
                        : "bg-[var(--browse-rose)]/28"
                    }`}
                  />
                </div>
                <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/40 to-transparent" />
                <div className="relative flex min-h-[240px] flex-col justify-end p-6 sm:min-h-[320px] sm:p-10">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/45">
                    Featured sheet
                  </p>
                  <h2 className="font-heading mt-2 text-3xl font-extrabold text-white sm:text-5xl">
                    {familyMeta?.label} {sheetSize.replace("x", "×")}
                  </h2>
                  <p className="mt-2 text-sm text-white/55 sm:text-base">
                    {featured.orientation} · {featured.min_sheets}–{featured.max_sheets} sheets ·{" "}
                    {resolutionDpi} dpi
                  </p>
                  <button
                    type="button"
                    onClick={() => setSelectedId(featured.id)}
                    className="mt-5 w-fit cursor-pointer rounded-sm bg-white px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-white/90"
                  >
                    {selectedId === featured.id ? "Selected" : "Select this look"}
                  </button>
                </div>
              </div>
            </section>
          )}

          {loading ? (
            <div className="px-4 sm:px-8">
              <div className="browse-shimmer h-7 w-48 rounded-sm" />
              <div className="mt-4 flex gap-4 overflow-hidden">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="browse-shimmer h-48 w-80 shrink-0 rounded-sm" />
                ))}
              </div>
            </div>
          ) : (
            <>
              <PosterRail
                title={`${familyMeta?.label} Gambit sheets`}
                subtitle={`${templates.length} print spreads · ${sheetSize.replace("x", "×")}`}
              >
                {templates.map((t, i) => (
                  <PosterCard
                    key={t.id}
                    title={`${familyMeta?.label} ${String(i + 1).padStart(2, "0")}`}
                    meta={`${t.min_sheets}–${t.max_sheets} sheets · ${sheetSize.replace("x", "×")}`}
                    tone={styleFamily === "traditional" ? "gold" : "rose"}
                    selected={selectedId === t.id}
                    previewImageUrl={t.preview_image_url}
                    previewFrames={t.preview_frames}
                    previewSpriteUrl={t.preview_sprite_url}
                    previewFrameCount={t.preview_frame_count}
                    onClick={() => setSelectedId(t.id)}
                  />
                ))}
              </PosterRail>

              <PosterRail title="More spreads" subtitle="Same size · swipe the light table">
                {templates.map((t, i) => (
                  <PosterCard
                    key={`more-${t.id}`}
                    title={`Spread ${i + 1}`}
                    meta={`${resolutionDpi} dpi · ${bitDepth}-bit`}
                    wide={false}
                    tone={styleFamily === "traditional" ? "ember" : "slate"}
                    selected={selectedId === t.id}
                    onClick={() => setSelectedId(t.id)}
                  />
                ))}
              </PosterRail>
            </>
          )}
        </div>
      )}
    </BrowseShell>
  );
}

export default function TemplatesPage() {
  return (
    <Suspense fallback={null}>
      <TemplatesPageContent />
    </Suspense>
  );
}

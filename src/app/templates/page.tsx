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
import { PageContainer } from "@/components/PageContainer";
import { Card } from "@/components/Card";
import { PreviewAnimation } from "@/components/PreviewAnimation";

const STYLE_FAMILIES = [
  {
    value: "traditional" as const,
    label: "Traditional",
    description: "Classic ceremonial looks — gold, mandap, velvet, formal story spreads",
  },
  {
    value: "candid" as const,
    label: "Candid",
    description: "Bright lifestyle candid packs — soft pastels, playful, modern spreads",
  },
];

/** Sheet sizes matching print packs (incl. Drive 15×28 @ 300 dpi). */
const SHEET_SIZE_OPTIONS: { value: string; label: string; group: string }[] = [
  { value: "15x28", label: "15×28 in", group: "Landscape spreads" },
  { value: "12x36", label: "12×36 in", group: "Landscape spreads" },
  { value: "16x12", label: "16×12 in", group: "Landscape spreads" },
  { value: "14x11", label: "14×11 in", group: "Landscape spreads" },
  { value: "12x9", label: "12×9 in", group: "Landscape spreads" },
  { value: "11x8", label: "11×8 in", group: "Landscape spreads" },
  { value: "10x8", label: "10×8 in", group: "Landscape spreads" },
  { value: "8.5x11", label: "8.5×11 in", group: "Landscape spreads" },
  { value: "7x5", label: "7×5 in", group: "Landscape spreads" },
  { value: "12x15", label: "12×15 in", group: "Portrait" },
  { value: "11x14", label: "11×14 in", group: "Portrait" },
  { value: "8x12", label: "8×12 in", group: "Portrait" },
  { value: "8x11", label: "8×11 in", group: "Portrait" },
  { value: "8x10", label: "8×10 in", group: "Portrait" },
  { value: "5x7", label: "5×7 in", group: "Portrait" },
  { value: "12x12", label: "12×12 in", group: "Square" },
  { value: "10x10", label: "10×10 in", group: "Square" },
  { value: "8x8", label: "8×8 in", group: "Square" },
];

const DPI_OPTIONS = [
  { value: 300, label: "300 dpi (print)" },
  { value: 150, label: "150 dpi (proof)" },
  { value: 600, label: "600 dpi (fine art)" },
];

const BIT_OPTIONS = [
  { value: 8, label: "RGB 8-bit", color_mode: "RGB" },
  { value: 16, label: "RGB 16-bit", color_mode: "RGB" },
  { value: 32, label: "RGB 32-bit", color_mode: "RGB" },
];

function normalizeSize(s: string | undefined | null): string {
  return (s || "").toLowerCase().replace(/×/g, "x").replace(/\s+/g, "");
}

function matchesStyleFamily(t: AvailableTemplate, family: string): boolean {
  const needle = family.toLowerCase();
  if (t.style_family) return t.style_family.toLowerCase() === needle;
  const tags = t.style_tags || [];
  // Unlabeled packs default to candid (gambit catalog model)
  if (tags.length === 0) return needle === "candid";
  return tags.some((tag) => {
    const v = (tag || "").toLowerCase();
    return v === needle || v.startsWith(needle) || v.includes(needle);
  });
}

function matchesSheetSize(t: AvailableTemplate, size: string): boolean {
  if (!t.sheet_size) return true;
  return normalizeSize(t.sheet_size) === normalizeSize(size);
}

function matchesDpi(t: AvailableTemplate, dpi: number): boolean {
  if (t.resolution_dpi == null) return true;
  return Number(t.resolution_dpi) === dpi;
}

function matchesBitDepth(t: AvailableTemplate, bit: number): boolean {
  if (t.bit_depth == null) return true;
  return Number(t.bit_depth) === bit;
}

function TemplatesPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const albumId = searchParams.get("albumId");

  const [styleFamily, setStyleFamily] = useState<"traditional" | "candid" | null>(null);
  const [sheetSize, setSheetSize] = useState("15x28");
  const [resolutionDpi, setResolutionDpi] = useState(300);
  const [bitDepth, setBitDepth] = useState(16);
  const [albumReady, setAlbumReady] = useState(false);

  const [templates, setTemplates] = useState<AvailableTemplate[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingAlbum, setLoadingAlbum] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [filterNote, setFilterNote] = useState("");

  // Prefill size / bit from album config
  useEffect(() => {
    if (!albumId) {
      const t = setTimeout(() => router.replace("/config"), 50);
      return () => clearTimeout(t);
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
        if (!cancelled) {
          setAlbumReady(true); // still allow filter UI without album meta
        }
      } finally {
        if (!cancelled) setLoadingAlbum(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [albumId, router]);

  const filters: AvailableTemplateFilters | null = useMemo(() => {
    if (!styleFamily) return null;
    const bitOpt = BIT_OPTIONS.find((b) => b.value === bitDepth);
    return {
      style_family: styleFamily,
      sheet_size: sheetSize,
      resolution_dpi: resolutionDpi,
      bit_depth: bitDepth,
      color_mode: bitOpt?.color_mode || "RGB",
    };
  }, [styleFamily, sheetSize, resolutionDpi, bitDepth]);

  // Fetch whenever filters are complete
  useEffect(() => {
    if (!albumId || !filters || !albumReady) return;
    let cancelled = false;
    setLoading(true);
    setError("");
    setFilterNote("");
    setSelectedId(null);
    (async () => {
      try {
        // Persist size/bit on album so later steps stay consistent
        try {
          await updateAlbum(Number(albumId), {
            album_size: filters.sheet_size,
          });
        } catch {
          // Non-fatal: listing can still proceed
        }

        const list = await getAvailableTemplates(Number(albumId), filters);
        if (cancelled) return;

        // Client-side refine when backend ignores or partially applies filters
        const refined = list.filter(
          (t) =>
            matchesStyleFamily(t, filters.style_family!) &&
            matchesSheetSize(t, filters.sheet_size!) &&
            matchesDpi(t, filters.resolution_dpi!) &&
            matchesBitDepth(t, filters.bit_depth!)
        );

        const usedClientFilter = refined.length !== list.length;
        if (usedClientFilter) {
          setFilterNote(
            `Showing ${refined.length} of ${list.length} templates after client filter (backend may not apply all catalog params yet).`
          );
        } else if (list.length > 0 && !list.some((t) => t.style_family || t.sheet_size || t.resolution_dpi != null || t.bit_depth != null)) {
          setFilterNote(
            "Catalog filters were sent to the API. Results may not yet be narrowed by dpi/bit until AGI → ATU forwards those fields."
          );
        }

        setTemplates(refined);
        if (refined.length === 1) setSelectedId(refined[0].id);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load templates");
        if (!cancelled) setTemplates([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [albumId, filters, albumReady]);

  async function handleConfirm() {
    if (!albumId || !selectedId) return;
    setError("");
    setSaving(true);
    try {
      await selectTemplate(Number(albumId), selectedId);
      router.push(`/background?albumId=${albumId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to select template");
    } finally {
      setSaving(false);
    }
  }

  if (!albumId) return null;

  if (loadingAlbum) {
    return (
      <PageContainer
        title="Choose Gambit templates"
        subtitle="Pick Traditional or Candid, then size, resolution, and color bit"
        backHref={`/config?albumId=${albumId}`}
      >
        <p className="text-slate-600">Loading album…</p>
      </PageContainer>
    );
  }

  const sizeGroups = Array.from(new Set(SHEET_SIZE_OPTIONS.map((o) => o.group)));

  return (
    <PageContainer
      title="Choose Gambit templates"
      subtitle="Style family → sheet size → dpi → color bit, then pick a matching pack"
      backHref={`/config?albumId=${albumId}`}
    >
      {error && (
        <div className="mb-6 rounded-xl bg-red-50 px-4 py-3 text-red-700 dark:bg-red-900/30 dark:text-red-300">
          {error}
        </div>
      )}

      {/* 1. Style family */}
      <section className="mb-8">
        <h2 className="font-heading text-lg font-semibold text-slate-800 dark:text-slate-100">
          1. Style family
        </h2>
        <p className="mt-1 text-sm text-slate-500">Traditional or Candid — each shows only that look.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {STYLE_FAMILIES.map((s) => {
            const selected = styleFamily === s.value;
            return (
              <Card
                key={s.value}
                className={`transition-all duration-200 ${
                  selected
                    ? "ring-2 ring-teal-500 ring-offset-2 shadow-lg dark:ring-offset-slate-900"
                    : "hover:border-teal-400 hover:shadow-md"
                }`}
                onClick={() => setStyleFamily(s.value)}
              >
                <p className="font-heading text-xl font-bold">{s.label}</p>
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{s.description}</p>
              </Card>
            );
          })}
        </div>
      </section>

      {/* 2–4. Size / dpi / bit — only after style chosen */}
      {styleFamily && (
        <section className="mb-8 space-y-5 rounded-2xl border border-slate-200 bg-white/60 p-5 dark:border-slate-700 dark:bg-slate-900/40 sm:p-6">
          <h2 className="font-heading text-lg font-semibold text-slate-800 dark:text-slate-100">
            2. Sheet size, resolution &amp; color bit
          </h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Sheet size
              </label>
              <select
                value={sheetSize}
                onChange={(e) => setSheetSize(e.target.value)}
                className="mt-1.5 w-full cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2.5 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
              >
                {sizeGroups.map((g) => (
                  <optgroup key={g} label={g}>
                    {SHEET_SIZE_OPTIONS.filter((o) => o.group === g).map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Resolution
              </label>
              <select
                value={resolutionDpi}
                onChange={(e) => setResolutionDpi(Number(e.target.value))}
                className="mt-1.5 w-full cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2.5 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
              >
                {DPI_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Color bit
              </label>
              <select
                value={bitDepth}
                onChange={(e) => setBitDepth(Number(e.target.value))}
                className="mt-1.5 w-full cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2.5 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
              >
                {BIT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <p className="text-xs text-slate-500">
            Filters match PSD metadata (canvas ↔ size@dpi, color mode, bit depth) when the catalog provides them.
          </p>
        </section>
      )}

      {/* Template list */}
      {styleFamily && (
        <section className="mb-4">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="font-heading text-lg font-semibold text-slate-800 dark:text-slate-100">
                3. Available templates
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {STYLE_FAMILIES.find((s) => s.value === styleFamily)?.label ?? styleFamily} ·{" "}
                {sheetSize.replace("x", "×")} · {resolutionDpi} dpi · RGB {bitDepth}-bit
              </p>
            </div>
            {!loading && (
              <p className="text-sm text-slate-500">
                {templates.length} match{templates.length === 1 ? "" : "es"}
              </p>
            )}
          </div>

          {filterNote && (
            <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-800/50 dark:bg-amber-950/40 dark:text-amber-200">
              {filterNote}
            </p>
          )}

          {loading ? (
            <p className="text-slate-600">Loading matching Gambits…</p>
          ) : templates.length === 0 ? (
            <Card>
              <p className="text-slate-600 dark:text-slate-400">
                No templates match{" "}
                {STYLE_FAMILIES.find((s) => s.value === styleFamily)?.label ?? styleFamily},{" "}
                {sheetSize.replace("x", "×")}, {resolutionDpi} dpi, RGB {bitDepth}-bit for this
                album&apos;s event.
              </p>
              <p className="mt-2 text-sm text-slate-500">
                Try another size or style family, or adjust event/orientation on the previous step.
              </p>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {templates.map((t) => {
                const hasFrames = t.preview_frames && t.preview_frames.length > 0;
                const hasSprite = t.preview_sprite_url && (t.preview_frame_count ?? 0) > 1;
                return (
                  <Card
                    key={t.id}
                    className={`group cursor-pointer transition-all duration-300 ease-out ${
                      selectedId === t.id
                        ? "ring-2 ring-teal-500 ring-offset-2 shadow-lg dark:ring-offset-slate-900"
                        : "hover:scale-[1.02] hover:border-teal-400 hover:shadow-lg"
                    }`}
                    onClick={() => setSelectedId(t.id)}
                  >
                    <div className="aspect-video w-full overflow-hidden rounded-lg bg-slate-200 dark:bg-slate-700">
                      {hasFrames ? (
                        <PreviewAnimation
                          mode="frames"
                          imageUrls={t.preview_frames}
                          intervalMs={1800}
                          animateOnHover
                          className="h-full w-full"
                        />
                      ) : hasSprite ? (
                        <PreviewAnimation
                          mode="sprite"
                          imageUrl={t.preview_sprite_url}
                          frameCount={t.preview_frame_count ?? 4}
                          durationMs={2000}
                          className="h-full w-full"
                        />
                      ) : t.preview_image_url ? (
                        <PreviewAnimation
                          mode="static"
                          imageUrl={t.preview_image_url}
                          className="h-full w-full transition-transform duration-300 ease-out group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-slate-500">
                          No preview
                        </div>
                      )}
                    </div>
                    <div className="mt-3">
                      <p className="font-medium">
                        {t.orientation} · {t.min_sheets}–{t.max_sheets} sheets
                      </p>
                      {(t.style_tags && t.style_tags.length > 0) || t.sheet_size ? (
                        <p className="mt-1 text-sm text-slate-500">
                          {[
                            ...(t.style_tags || []).slice(0, 2),
                            t.sheet_size ? t.sheet_size.replace(/x/gi, "×") : null,
                            t.resolution_dpi != null ? `${t.resolution_dpi} dpi` : null,
                            t.bit_depth != null ? `${t.bit_depth}-bit` : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      ) : null}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      )}

      <div className="mt-8 flex flex-wrap gap-3 border-t border-slate-200 pt-6 dark:border-slate-700">
        <button
          type="button"
          disabled={!selectedId || saving || templates.length === 0 || !styleFamily}
          onClick={handleConfirm}
          className="cursor-pointer rounded-xl bg-teal-600 px-6 py-3 font-semibold text-white shadow-md transition duration-200 hover:scale-[1.02] hover:bg-teal-700 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? "Applying…" : "Next"}
        </button>
        <Link
          href={`/config?albumId=${albumId}`}
          className="cursor-pointer rounded-xl border border-slate-300 px-6 py-3 font-medium transition duration-200 hover:scale-[1.02] hover:border-teal-400 hover:shadow dark:border-slate-600 dark:text-slate-300"
        >
          Back
        </Link>
      </div>
    </PageContainer>
  );
}

export default function TemplatesPage() {
  return (
    <Suspense fallback={null}>
      <TemplatesPageContent />
    </Suspense>
  );
}

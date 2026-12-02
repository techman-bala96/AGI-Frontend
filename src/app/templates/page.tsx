"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { getAvailableTemplates, selectTemplate } from "@/lib/api";
import { PageContainer } from "@/components/PageContainer";
import { Card } from "@/components/Card";
import { PreviewAnimation } from "@/components/PreviewAnimation";

function TemplatesPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const albumId = searchParams.get("albumId");
  const [templates, setTemplates] = useState<
    Array<{
      id: string;
      preview_image_url?: string;
      preview_frames?: string[];
      preview_sprite_url?: string;
      preview_frame_count?: number;
      min_sheets: number;
      max_sheets: number;
      orientation: string;
      version: string;
      style_tags?: string[];
    }>
  >([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!albumId) {
      // Defer redirect so client-side navigation from config "Next" has time to set albumId in the URL
      const t = setTimeout(() => {
        router.replace("/config");
      }, 50);
      return () => clearTimeout(t);
    }
    let cancelled = false;
    (async () => {
      try {
        const list = await getAvailableTemplates(Number(albumId));
        if (!cancelled) {
          setTemplates(list);
          if (list.length === 1) setSelectedId(list[0].id);
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load templates");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [albumId, router]);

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
  if (loading) {
    return (
      <PageContainer
        title="Choose a template"
        subtitle="Templates filtered by your album's event type, orientation, and sheet count"
        backHref={`/config?albumId=${albumId}`}
        albumId={albumId}
        step="templates"
      >
        <p className="text-slate-600 loading-pulse">Loading templates…</p>
      </PageContainer>
    );
  }

  return (
    <PageContainer
      title="Choose a template"
      subtitle="Templates filtered by your album’s event type, orientation, and sheet count"
      backHref={`/config?albumId=${albumId}`}
      albumId={albumId}
      step="templates"
    >
      {error && (
        <div className="mb-6 rounded-xl bg-red-50 px-4 py-3 text-red-700 dark:bg-red-900/30 dark:text-red-300">
          {error}
        </div>
      )}
      {templates.length === 0 ? (
        <Card>
          <p className="text-slate-600 dark:text-slate-400">
            Nothing loaded. No templates match this album&apos;s event type, orientation, and sheet count.
          </p>
          <p className="mt-2 text-sm text-slate-500">
            Try adjusting your album configuration, or use Back to return.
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
                  {t.style_tags && t.style_tags.length > 0 && (
                    <p className="mt-1 text-sm text-slate-500">
                      {t.style_tags.slice(0, 3).join(", ")}
                    </p>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <div className="mt-8 flex flex-wrap gap-3 border-t border-slate-200 pt-6 dark:border-slate-700">
        <button
          type="button"
          disabled={!selectedId || saving || templates.length === 0}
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

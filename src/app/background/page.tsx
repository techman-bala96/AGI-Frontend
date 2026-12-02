"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { setBackgroundConfig } from "@/lib/api";
import { StudioShell } from "@/components/browse/StudioShell";

function hexToRgb(hex: string): string {
  const m = hex.match(/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i);
  if (!m) return "0,0,0";
  return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)].join(",");
}

const PRESET_COLORS = [
  "#ffffff", "#f8fafc", "#e2e8f0", "#94a3b8", "#475569", "#0f172a",
  "#fef3c7", "#f59e0b", "#fce7f3", "#ec4899", "#ccfbf1", "#0d9488",
  "#1c1917", "#292524", "#44403c", "#c4a35a",
];

function BackgroundPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const albumId = searchParams.get("albumId");
  const [hex, setHex] = useState("#1c1917");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!albumId) router.replace("/config");
  }, [albumId, router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!albumId) return;
    if (searchParams.get("demo") === "1") {
      router.push(`/faces?albumId=${albumId}&demo=1`);
      return;
    }
    setLoading(true);
    try {
      await setBackgroundConfig(Number(albumId), {
        global_default_hex: hex,
        global_default_rgb: hexToRgb(hex),
      });
      router.push(`/faces?albumId=${albumId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setLoading(false);
    }
  }

  if (!albumId) return null;

  return (
    <StudioShell>
      <div className="browse-rise mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--studio-foil)]">
          Background
        </p>
        <h1 className="font-display mt-3 text-4xl text-[var(--studio-paper)]">Sheet color</h1>
        <p className="mt-2 text-white/50">Global background for Gambit sheets — refine per sheet later.</p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-6">
          {error && (
            <p className="rounded-sm border border-red-500/30 bg-red-950/40 px-3 py-2 text-sm text-red-200">
              {error}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="color"
              value={hex}
              onChange={(e) => setHex(e.target.value)}
              className="h-12 w-16 cursor-pointer rounded-sm border border-[var(--studio-foil)]/30 bg-transparent"
            />
            <input
              type="text"
              value={hex}
              onChange={(e) => setHex(e.target.value)}
              className="browse-field w-32 font-mono text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {PRESET_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setHex(c)}
                className="h-8 w-8 rounded-full border border-white/20"
                style={{ backgroundColor: c }}
                title={c}
              />
            ))}
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="submit"
              disabled={loading}
              className="rounded-sm bg-[var(--studio-foil)] px-6 py-3 text-xs font-semibold uppercase tracking-[0.1em] text-[#100e0c] disabled:opacity-50"
            >
              {loading ? "Saving…" : "Continue"}
            </button>
            <Link
              href={`/faces?albumId=${albumId}`}
              className="studio-outline-btn rounded-sm px-6 py-3 text-xs font-semibold uppercase tracking-[0.1em]"
            >
              Skip
            </Link>
          </div>
        </form>
      </div>
    </StudioShell>
  );
}

export default function BackgroundPage() {
  return (
    <Suspense fallback={null}>
      <BackgroundPageContent />
    </Suspense>
  );
}

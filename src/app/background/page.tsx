"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { setBackgroundConfig } from "@/lib/api";
import { PageContainer } from "@/components/PageContainer";
import { Card } from "@/components/Card";

function hexToRgb(hex: string): string {
  const m = hex.match(/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i);
  if (!m) return "0,0,0";
  return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)].join(",");
}

function rgbToHex(r: number, g: number, b: number): string {
  return "#" + [r, g, b].map((x) => x.toString(16).padStart(2, "0")).join("");
}

const PRESET_COLORS = [
  "#ffffff",
  "#f8fafc",
  "#f1f5f9",
  "#e2e8f0",
  "#cbd5e1",
  "#94a3b8",
  "#64748b",
  "#475569",
  "#334155",
  "#1e293b",
  "#0f172a",
  "#fef3c7",
  "#fde68a",
  "#fcd34d",
  "#f59e0b",
  "#d97706",
  "#fce7f3",
  "#fbcfe8",
  "#f9a8d4",
  "#ec4899",
  "#db2777",
  "#ccfbf1",
  "#99f6e4",
  "#5eead4",
  "#14b8a6",
  "#0d9488",
];

function BackgroundPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const albumId = searchParams.get("albumId");
  const [hex, setHex] = useState("#f8fafc");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!albumId) router.replace("/config");
  }, [albumId, router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!albumId) return;
    setError("");
    setLoading(true);
    try {
      const rgb = hexToRgb(hex);
      await setBackgroundConfig(Number(albumId), {
        global_default_hex: hex,
        global_default_rgb: rgb,
      });
      router.push(`/faces?albumId=${albumId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save background");
    } finally {
      setLoading(false);
    }
  }

  if (!albumId) return null;

  return (
    <PageContainer
      title="Background & color"
      subtitle="Set a global background for all sheets (per-sheet overrides available later)"
      backHref={`/templates?albumId=${albumId}`}
      albumId={albumId}
      step="background"
    >
      <Card>
        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">
              {error}
            </p>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Background color
            </label>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <input
                type="color"
                value={hex}
                onChange={(e) => setHex(e.target.value)}
                className="h-12 w-20 cursor-pointer rounded-lg border border-slate-300 dark:border-slate-600"
              />
              <input
                type="text"
                value={hex}
                onChange={(e) => {
                  const v = e.target.value;
                  if (/^#[0-9a-fA-F]{0,6}$/.test(v) || v === "") setHex(v || "#");
                }}
                className="w-28 rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                placeholder="#f8fafc"
              />
            </div>
          </div>
          <div>
            <span className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Presets
            </span>
            <div className="mt-2 flex flex-wrap gap-2">
              {PRESET_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setHex(color)}
                  className="h-8 w-8 rounded-full border-2 border-slate-300 shadow-sm transition hover:scale-110 dark:border-slate-600"
                  style={{ backgroundColor: color }}
                  title={color}
                />
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-teal-600 px-6 py-3 font-semibold text-white transition hover:bg-teal-700 disabled:opacity-50"
            >
              {loading ? "Saving…" : "Continue"}
            </button>
            <Link
              href={`/faces?albumId=${albumId}`}
              className="rounded-xl border border-slate-300 px-6 py-3 font-medium dark:border-slate-600 dark:text-slate-300"
            >
              Skip
            </Link>
          </div>
        </form>
      </Card>
    </PageContainer>
  );
}

export default function BackgroundPage() {
  return (
    <Suspense fallback={null}>
      <BackgroundPageContent />
    </Suspense>
  );
}

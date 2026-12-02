"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { dashboardInProgress, dashboardCompleted, dashboardFailed } from "@/lib/api";
import { StudioShell } from "@/components/browse/StudioShell";
import { BrandMarkIcon } from "@/components/browse/BrandMark";
import { PosterRail } from "@/components/browse/PosterRail";
import { PosterCard } from "@/components/browse/PosterCard";

type AlbumSummary = {
  id: number;
  title: string;
  status: string;
  sheet_count: number;
  progress_message?: string;
  output_pdf_url?: string;
};

export default function DashboardPage() {
  const router = useRouter();
  const [inProgress, setInProgress] = useState<AlbumSummary[]>([]);
  const [completed, setCompleted] = useState<AlbumSummary[]>([]);
  const [failed, setFailed] = useState<AlbumSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const token = typeof window !== "undefined" ? localStorage.getItem("album_builder_token") : null;
    if (!token) {
      router.replace("/");
      return;
    }
    load();
  }, [router]);

  async function load() {
    try {
      const [ip, co, fa] = await Promise.all([
        dashboardInProgress(),
        dashboardCompleted(),
        dashboardFailed(),
      ]);
      setInProgress(ip);
      setCompleted(co);
      setFailed(fa);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load albums");
    } finally {
      setLoading(false);
    }
  }

  function handleLogout() {
    localStorage.removeItem("album_builder_token");
    router.replace("/");
  }

  const featured = inProgress[0] || completed[0] || null;
  const empty = !loading && !inProgress.length && !completed.length && !failed.length;

  return (
    <StudioShell ctaHref="/config" ctaLabel="New album">
      <section className="browse-rise mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--studio-foil)]">
              Studio
            </p>
            <h1 className="font-display mt-3 text-4xl text-[var(--studio-paper)] sm:text-5xl">
              {featured ? featured.title : "Your albums"}
            </h1>
            <p className="mt-3 max-w-lg text-white/50">
              {featured
                ? featured.progress_message || `${featured.sheet_count} sheets · ${featured.status}`
                : "Export-ready projects, in progress, and retries — same chrome on every step."}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="text-xs font-semibold uppercase tracking-[0.12em] text-white/40 hover:text-white"
          >
            Sign out
          </button>
        </div>
      </section>

      {error && (
        <div className="mx-auto mt-4 max-w-7xl px-4 text-sm text-red-300 sm:px-8">{error}</div>
      )}

      {loading ? (
        <div className="mt-10 px-4 sm:px-8">
          <div className="browse-shimmer h-40 max-w-xl rounded-sm" />
        </div>
      ) : empty ? (
        <div className="mx-auto mt-10 max-w-7xl px-4 pb-20 sm:px-8">
          <div className="rounded-sm border border-[var(--studio-foil)]/25 bg-white/[0.03] p-8">
            <h2 className="font-display text-2xl text-[var(--studio-paper)]">No albums yet</h2>
            <p className="mt-2 text-white/50">Start with an Indian event pack, then Traditional, Candid, or both.</p>
            <Link
              href="/config"
              className="mt-6 inline-flex rounded-sm bg-[var(--studio-foil)] px-5 py-3 text-xs font-semibold uppercase tracking-[0.1em] text-[#100e0c]"
            >
              Create album
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-10 space-y-10 pb-8">
          {completed.length > 0 && (
            <PosterRail title="Ready to export" subtitle="Print-ready albums">
              {completed.map((a) => (
                <PosterCard
                  key={a.id}
                  title={a.title}
                  meta={`${a.sheet_count} sheets`}
                  tone="gold"
                  badge="Ready"
                  onClick={() => {
                    if (a.output_pdf_url) window.open(a.output_pdf_url, "_blank");
                    else router.push(`/config?albumId=${a.id}`);
                  }}
                />
              ))}
            </PosterRail>
          )}
          {inProgress.length > 0 && (
            <PosterRail title="In progress" subtitle="Continue where you left">
              {inProgress.map((a) => (
                <PosterCard
                  key={a.id}
                  title={a.title}
                  meta={a.progress_message || a.status}
                  tone="ember"
                  badge="Open"
                  onClick={() => router.push(`/config?albumId=${a.id}`)}
                />
              ))}
            </PosterRail>
          )}
          {failed.length > 0 && (
            <PosterRail title="Needs attention" subtitle="Retry these albums">
              {failed.map((a) => (
                <PosterCard
                  key={a.id}
                  title={a.title}
                  meta={a.status}
                  tone="slate"
                  badge="Retry"
                  onClick={() => router.push(`/config?albumId=${a.id}`)}
                />
              ))}
            </PosterRail>
          )}
        </div>
      )}

      <section className="browse-rise mx-auto max-w-7xl px-4 pb-24 sm:px-6 lg:px-8">
        <div className="studio-gold-grid-card grid gap-6 rounded-sm p-5 md:grid-cols-3 md:p-6">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/40">Render &amp; export</p>
            <p className="mt-3 text-sm text-[var(--studio-foil)]">PDF print ready</p>
            <p className="mt-1 text-xs text-white/40">Recommended · 300 dpi RGB</p>
            <p className="mt-3 text-sm text-white/55">TIFF high resolution</p>
          </div>
          <div className="flex flex-col items-center justify-center text-center">
            <BrandMarkIcon size={48} className="h-12 w-12 rounded-sm opacity-90" />
            <p className="mt-3 text-sm text-white/70">
              {featured?.output_pdf_url
                ? "Album generation complete. Assets ready to export."
                : "Finish a project to unlock export."}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/40">Export summary</p>
            <ul className="mt-3 space-y-1 text-xs text-white/50">
              <li>15×28 · 300 dpi · 16-bit RGB</li>
              <li>Traditional · Candid · Combined looks</li>
              <li>Print-ready PDF / TIFF</li>
            </ul>
            <button
              type="button"
              disabled={!featured?.output_pdf_url}
              onClick={() => featured?.output_pdf_url && window.open(featured.output_pdf_url, "_blank")}
              className="mt-4 w-full rounded-sm bg-[var(--studio-foil)] px-4 py-3 text-xs font-semibold uppercase tracking-[0.1em] text-[#100e0c] disabled:opacity-40"
            >
              Export album
            </button>
          </div>
        </div>
      </section>
    </StudioShell>
  );
}

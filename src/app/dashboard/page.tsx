"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  dashboardInProgress,
  dashboardCompleted,
  dashboardFailed,
} from "@/lib/api";
import { BrowseShell } from "@/components/browse/BrowseShell";
import { PosterRail } from "@/components/browse/PosterRail";
import { PosterCard } from "@/components/browse/PosterCard";

type AlbumSummary = {
  id: number;
  title: string;
  status: string;
  sheet_count: number;
  progress_message?: string;
  output_pdf_url?: string;
  render_job_id?: number;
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
    setError("");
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
  const empty = !loading && inProgress.length === 0 && completed.length === 0 && failed.length === 0;

  return (
    <BrowseShell variant="app">
      {/* Hero */}
      <section className="browse-rise relative mb-10 min-h-[48vh] px-4 pt-4 sm:mb-14 sm:min-h-[56vh] sm:px-8 md:pt-8">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="browse-hero-media absolute inset-0 bg-gradient-to-br from-[#2a1c14] via-[#12141c] to-[#07080b]" />
          <div className="absolute inset-0 bg-gradient-to-r from-[var(--browse-bg)] via-[var(--browse-bg)]/70 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[var(--browse-bg)] via-transparent to-transparent" />
        </div>

        <div className="relative max-w-2xl px-4 pt-8 sm:px-8 sm:pt-16">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 md:hidden" />
          <div className="mb-6 hidden justify-end gap-3 md:flex">
            <Link
              href="/config"
              className="cursor-pointer rounded-sm bg-[var(--studio-foil)] px-4 py-2 text-sm font-semibold text-[#100e0c] transition hover:brightness-110"
            >
              New album
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="cursor-pointer text-sm font-medium text-white/55 transition hover:text-white"
            >
              Sign out
            </button>
          </div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--studio-foil)]">
            Your studio
          </p>
          <h1 className="font-heading mt-3 text-3xl font-extrabold leading-[1.05] tracking-tight text-[var(--studio-paper)] sm:text-5xl md:text-6xl">
            {featured ? featured.title : "Albums, crafted for the occasion"}
          </h1>
          <p className="mt-4 max-w-lg text-base text-white/55 sm:text-lg">
            {featured
              ? featured.progress_message ||
                `${featured.sheet_count} sheets · ${featured.status}`
              : "Pick an Indian event pack, choose Traditional or Candid, then assemble Gambit sheets with studio edit tools."}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            {featured ? (
              <Link
                href={`/config?albumId=${featured.id}`}
                className="cursor-pointer rounded-sm bg-white px-5 py-3 text-sm font-semibold text-black transition hover:bg-white/90"
              >
                Continue
              </Link>
            ) : null}
            <Link
              href="/config"
              className="cursor-pointer rounded-sm border border-white/25 bg-white/5 px-5 py-3 text-sm font-semibold text-white backdrop-blur transition hover:border-white/40 hover:bg-white/10"
            >
              Start a new album
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="cursor-pointer text-sm font-medium text-white/45 underline md:hidden"
            >
              Sign out
            </button>
          </div>
        </div>
      </section>

      {error && (
        <div className="mx-4 mb-8 rounded-sm border border-red-500/30 bg-red-950/40 px-4 py-3 text-sm text-red-200 sm:mx-8">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-10 px-4 sm:px-8">
          <div className="browse-shimmer h-8 w-48 rounded-sm" />
          <div className="flex gap-4 overflow-hidden">
            {[1, 2, 3].map((i) => (
              <div key={i} className="browse-shimmer h-44 w-80 shrink-0 rounded-sm" />
            ))}
          </div>
        </div>
      ) : empty ? (
        <section className="browse-rise browse-rise-delay-1 px-4 sm:px-8">
          <div className="max-w-xl rounded-sm border border-white/10 bg-white/[0.03] p-8">
            <h2 className="font-heading text-2xl font-bold text-[var(--studio-paper)]">No albums yet</h2>
            <p className="mt-2 text-white/55">
              Create your first album — event pack, Traditional or Candid, then Gambit sheets.
            </p>
            <Link
              href="/config"
              className="mt-6 inline-flex cursor-pointer rounded-sm bg-[var(--studio-foil)] px-5 py-3 text-sm font-semibold text-[#100e0c] transition hover:brightness-110"
            >
              Create album
            </Link>
          </div>
        </section>
      ) : (
        <div className="space-y-10 sm:space-y-12">
          {inProgress.length > 0 && (
            <div className="browse-rise browse-rise-delay-1">
              <PosterRail title="Continue" subtitle="Albums still in motion">
                {inProgress.map((a) => (
                  <PosterCard
                    key={a.id}
                    title={a.title}
                    meta={a.progress_message || `${a.sheet_count} sheets`}
                    tone="ember"
                    badge="In progress"
                    onClick={() => router.push(`/config?albumId=${a.id}`)}
                  />
                ))}
              </PosterRail>
            </div>
          )}

          {completed.length > 0 && (
            <div className="browse-rise browse-rise-delay-2">
              <PosterRail title="Ready" subtitle="Print-ready titles">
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
            </div>
          )}

          {failed.length > 0 && (
            <div className="browse-rise browse-rise-delay-3">
              <PosterRail title="Needs a retake" subtitle="Pick up where it stalled">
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
            </div>
          )}
        </div>
      )}
    </BrowseShell>
  );
}

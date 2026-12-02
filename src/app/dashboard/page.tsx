"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  dashboardInProgress,
  dashboardCompleted,
  dashboardFailed,
  triggerRender,
  type AlbumSummary,
} from "@/lib/api";
import { PageContainer } from "@/components/PageContainer";
import { Card } from "@/components/Card";
import { PrimaryButton, PrimaryLink, SecondaryButton } from "@/components/ui/PrimaryButton";

function isReadyToReview(a: AlbumSummary) {
  return (
    a.status === "AUTO_FILLED" ||
    a.status === "MANUAL_OVERRIDE" ||
    a.progress_message === "Edit in Pro Editor" ||
    a.progress_message?.toLowerCase().includes("ready to review")
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const [inProgress, setInProgress] = useState<AlbumSummary[]>([]);
  const [completed, setCompleted] = useState<AlbumSummary[]>([]);
  const [failed, setFailed] = useState<AlbumSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [renderingId, setRenderingId] = useState<number | null>(null);
  const [actionMessage, setActionMessage] = useState("");

  useEffect(() => {
    const token = typeof window !== "undefined" ? localStorage.getItem("album_builder_token") : null;
    if (!token) {
      router.replace("/");
      return;
    }
    void load();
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
      setError(e instanceof Error ? e.message : "Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  }

  // Light poll while any album is filling or rendering
  useEffect(() => {
    const busy = inProgress.some((a) =>
      ["AUTO_FILL_RUNNING", "RENDER_RUNNING", "QUEUED", "PROCESSING"].includes(a.status)
    );
    if (!busy) return;
    const t = setInterval(() => {
      void load();
    }, 4000);
    return () => clearInterval(t);
  }, [inProgress]);

  async function handleRender(albumId: number) {
    setError("");
    setActionMessage("");
    setRenderingId(albumId);
    try {
      const res = await triggerRender(albumId);
      setActionMessage(`Render queued (job #${res.job_id}). This list will refresh as it runs.`);
      for (let i = 0; i < 30; i++) {
        await new Promise((r) => setTimeout(r, 1500));
        const [ip, co, fa] = await Promise.all([
          dashboardInProgress(),
          dashboardCompleted(),
          dashboardFailed(),
        ]);
        setInProgress(ip);
        setCompleted(co);
        setFailed(fa);
        const still = ip.some(
          (a) => a.id === albumId && (a.status === "RENDER_RUNNING" || a.status === "AUTO_FILLED")
        );
        const done = co.some((a) => a.id === albumId);
        const failedAlbum = fa.some((a) => a.id === albumId);
        if (done || failedAlbum || !still) break;
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Render failed");
    } finally {
      setRenderingId(null);
    }
  }

  function handleLogout() {
    localStorage.removeItem("album_builder_token");
    router.replace("/");
  }

  const ready = inProgress.filter(isReadyToReview);
  const working = inProgress.filter((a) => !isReadyToReview(a));

  if (loading) {
    return (
      <PageContainer title="Dashboard">
        <p className="text-slate-600">Loading albums…</p>
      </PageContainer>
    );
  }

  return (
    <PageContainer
      title="Dashboard"
      subtitle="Albums in progress, ready to review, and print-ready downloads"
      wide
      actions={
        <SecondaryButton onClick={handleLogout} className="!w-auto">
          Sign out
        </SecondaryButton>
      }
    >
      <div className="mb-8">
        <PrimaryLink href="/config">New album</PrimaryLink>
      </div>

      {error && (
        <div className="mb-6 rounded-xl bg-red-50 px-4 py-3 text-red-700 dark:bg-red-900/30 dark:text-red-300">
          {error}
        </div>
      )}
      {actionMessage && (
        <div className="mb-6 rounded-xl bg-teal-50 px-4 py-3 text-teal-800 dark:bg-teal-900/30 dark:text-teal-200">
          {actionMessage}
        </div>
      )}

      {ready.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-4 font-heading text-xl font-bold">Ready to review</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ready.map((a) => (
              <Card key={a.id}>
                <h3 className="font-semibold">{a.title}</h3>
                <p className="mt-1 text-sm text-slate-500">
                  {a.progress_message || "Ready to review & render"}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {a.sheet_count} sheets · {a.status}
                </p>
                <div className="mt-4 flex flex-col gap-2">
                  <PrimaryLink href={`/review?albumId=${a.id}`}>Open slot editor</PrimaryLink>
                  <PrimaryButton
                    onClick={() => handleRender(a.id)}
                    disabled={renderingId === a.id}
                  >
                    {renderingId === a.id ? "Rendering…" : "Render / Export"}
                  </PrimaryButton>
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      {working.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-4 font-heading text-xl font-bold">In progress</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {working.map((a) => (
              <Card key={a.id}>
                <h3 className="font-semibold">{a.title}</h3>
                <p className="mt-1 text-sm text-slate-500">{a.progress_message || a.status}</p>
                <p className="mt-1 text-xs text-slate-400">{a.sheet_count} sheets</p>
                <Link
                  href={`/faces?albumId=${a.id}`}
                  className="mt-3 inline-block text-sm font-medium text-teal-600 hover:underline"
                >
                  Continue wizard →
                </Link>
              </Card>
            ))}
          </div>
        </section>
      )}

      {completed.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-4 font-heading text-xl font-bold">Completed</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {completed.map((a) => (
              <Card key={a.id}>
                <h3 className="font-semibold">{a.title}</h3>
                <p className="mt-1 text-xs text-slate-500">{a.sheet_count} sheets</p>
                <div className="mt-3 flex flex-col gap-2">
                  {a.output_pdf_url && (
                    <a
                      href={a.output_pdf_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center justify-center rounded-xl bg-teal-600 px-4 text-sm font-semibold text-white hover:bg-teal-700"
                    >
                      Download PDF
                    </a>
                  )}
                  <PrimaryLink href={`/review?albumId=${a.id}`}>Reopen editor</PrimaryLink>
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      {failed.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-4 font-heading text-xl font-bold">Failed</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {failed.map((a) => (
              <Card key={a.id} className="border-red-200 dark:border-red-900/50">
                <h3 className="font-semibold">{a.title}</h3>
                <p className="mt-1 text-sm text-red-600 dark:text-red-400">{a.status}</p>
                <Link
                  href={`/config?albumId=${a.id}`}
                  className="mt-3 inline-block text-sm font-medium text-teal-600 hover:underline"
                >
                  Try again →
                </Link>
              </Card>
            ))}
          </div>
        </section>
      )}

      {inProgress.length === 0 && completed.length === 0 && failed.length === 0 && (
        <Card>
          <p className="text-slate-600 dark:text-slate-400">
            No albums yet. Create your first album — register faces with crops, brief slots, then fill.
          </p>
          <PrimaryLink href="/config" className="mt-4">
            Create album
          </PrimaryLink>
        </Card>
      )}
    </PageContainer>
  );
}

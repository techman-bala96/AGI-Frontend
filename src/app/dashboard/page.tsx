"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  dashboardInProgress,
  dashboardCompleted,
  dashboardFailed,
  triggerRender,
} from "@/lib/api";
import { PageContainer } from "@/components/PageContainer";
import { Card } from "@/components/Card";

type AlbumSummary = {
  id: number;
  title: string;
  status: string;
  sheet_count: number;
  progress_message?: string;
  output_pdf_url?: string;
  render_job_id?: number;
};

function isReadyToReview(status: string) {
  return status === "AUTO_FILLED";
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

  const load = useCallback(async () => {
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
  }, []);

  useEffect(() => {
    const token = typeof window !== "undefined" ? localStorage.getItem("album_builder_token") : null;
    if (!token) {
      router.replace("/");
      return;
    }
    load();
  }, [router, load]);

  // Light poll while any album is filling or rendering
  useEffect(() => {
    const busy = inProgress.some((a) =>
      ["AUTO_FILL_RUNNING", "RENDER_RUNNING", "QUEUED", "PROCESSING"].includes(a.status)
    );
    if (!busy) return;
    const t = setInterval(() => {
      load();
    }, 4000);
    return () => clearInterval(t);
  }, [inProgress, load]);

  async function handleRender(albumId: number) {
    setRenderingId(albumId);
    setActionMessage("");
    setError("");
    try {
      const res = await triggerRender(albumId);
      setActionMessage(`Render queued (job #${res.job_id}). This list will refresh as it runs.`);
      await load();
      // Poll until album leaves in-progress (READY → completed) or fails
      for (let i = 0; i < 30; i++) {
        await new Promise((r) => setTimeout(r, 1500));
        await load();
        const still = (await dashboardInProgress()).some(
          (a) => a.id === albumId && (a.status === "RENDER_RUNNING" || a.status === "AUTO_FILLED")
        );
        const done = (await dashboardCompleted()).some((a) => a.id === albumId);
        const failedAlbum = (await dashboardFailed()).some((a) => a.id === albumId);
        if (done || failedAlbum || !still) break;
      }
      await load();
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

  const readyToReview = inProgress.filter((a) => isReadyToReview(a.status));
  const activeInProgress = inProgress.filter((a) => !isReadyToReview(a.status));
  const empty =
    activeInProgress.length === 0 &&
    readyToReview.length === 0 &&
    completed.length === 0 &&
    failed.length === 0;

  if (loading) {
    return (
      <PageContainer title="Dashboard">
        <p className="text-slate-600 dark:text-slate-400">Loading…</p>
      </PageContainer>
    );
  }

  return (
    <PageContainer title="Dashboard" subtitle="Manage your albums">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <Link
          href="/config"
          className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-xl bg-teal-600 px-5 py-2.5 text-center font-semibold text-white transition hover:bg-teal-700 sm:w-auto"
        >
          New album
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium dark:border-slate-600 dark:text-slate-300 sm:w-auto"
        >
          Sign out
        </button>
      </div>

      {error && (
        <div className="mb-6 break-words rounded-xl bg-red-50 px-4 py-3 text-red-700 dark:bg-red-900/30 dark:text-red-300">
          {error}
        </div>
      )}
      {actionMessage && (
        <div className="mb-6 rounded-xl bg-teal-50 px-4 py-3 text-teal-800 dark:bg-teal-900/30 dark:text-teal-200">
          {actionMessage}
        </div>
      )}

      {readyToReview.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-4 text-lg font-bold sm:text-xl">Ready to review</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {readyToReview.map((a) => (
              <Card key={a.id}>
                <h3 className="font-semibold break-words">{a.title}</h3>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {a.progress_message || "Ready to review & render"}
                </p>
                <p className="mt-1 text-xs text-slate-400">{a.sheet_count} sheets</p>
                <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                  <button
                    type="button"
                    disabled={renderingId === a.id}
                    onClick={() => handleRender(a.id)}
                    className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-lg bg-teal-600 px-3 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {renderingId === a.id ? "Rendering…" : "Render / Export"}
                  </button>
                  <Link
                    href={`/upload?albumId=${a.id}`}
                    className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium dark:border-slate-600 dark:text-slate-300"
                  >
                    Re-upload
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      {activeInProgress.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-4 text-lg font-bold sm:text-xl">In progress</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {activeInProgress.map((a) => (
              <Card key={a.id}>
                <h3 className="font-semibold break-words">{a.title}</h3>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {a.progress_message || a.status}
                </p>
                <p className="mt-1 text-xs text-slate-400">{a.sheet_count} sheets</p>
                <Link
                  href={`/config?albumId=${a.id}`}
                  className="mt-3 inline-flex min-h-11 cursor-pointer items-center text-sm font-medium text-teal-600 hover:underline"
                >
                  Open →
                </Link>
              </Card>
            ))}
          </div>
        </section>
      )}

      {completed.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-4 text-lg font-bold sm:text-xl">Completed</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {completed.map((a) => (
              <Card key={a.id}>
                <h3 className="font-semibold break-words">{a.title}</h3>
                <p className="mt-1 text-xs text-slate-500">{a.sheet_count} sheets</p>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                  {a.output_pdf_url && (
                    <a
                      href={a.output_pdf_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg bg-teal-600 px-3 py-2 text-sm font-medium text-white hover:bg-teal-700"
                    >
                      Download PDF
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={renderingId === a.id}
                    onClick={() => handleRender(a.id)}
                    className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium dark:border-slate-600 dark:text-slate-300 disabled:opacity-60"
                  >
                    {renderingId === a.id ? "Starting…" : "Re-render"}
                  </button>
                  <Link
                    href={`/config?albumId=${a.id}`}
                    className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium dark:border-slate-600 dark:text-slate-300"
                  >
                    Reopen
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      {failed.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-4 text-lg font-bold sm:text-xl">Failed</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {failed.map((a) => (
              <Card key={a.id} className="border-red-200 dark:border-red-900/50">
                <h3 className="font-semibold break-words">{a.title}</h3>
                <p className="mt-1 text-sm text-red-600 dark:text-red-400">{a.status}</p>
                <Link
                  href={`/config?albumId=${a.id}`}
                  className="mt-3 inline-flex min-h-11 cursor-pointer items-center text-sm font-medium text-teal-600 hover:underline"
                >
                  Try again →
                </Link>
              </Card>
            ))}
          </div>
        </section>
      )}

      {empty && (
        <Card>
          <p className="text-slate-600 dark:text-slate-400">
            No albums yet. Create your first album to get started.
          </p>
          <Link
            href="/config"
            className="mt-4 inline-flex min-h-11 cursor-pointer items-center font-medium text-teal-600 hover:underline"
          >
            Create album →
          </Link>
        </Card>
      )}
    </PageContainer>
  );
}

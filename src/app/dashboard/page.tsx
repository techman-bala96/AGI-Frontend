"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  dashboardInProgress,
  dashboardCompleted,
  dashboardFailed,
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
      setError(e instanceof Error ? e.message : "Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  }

  function handleLogout() {
    localStorage.removeItem("album_builder_token");
    router.replace("/");
  }

  if (loading) {
    return (
      <PageContainer title="Dashboard">
        <p className="text-slate-600">Loading…</p>
      </PageContainer>
    );
  }

  return (
    <PageContainer title="Dashboard" subtitle="Manage your albums">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/config"
          className="cursor-pointer rounded-xl bg-teal-600 px-5 py-2.5 font-semibold text-white transition hover:bg-teal-700"
        >
          New album
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="cursor-pointer rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium dark:border-slate-600 dark:text-slate-300"
        >
          Sign out
        </button>
      </div>

      {error && (
        <div className="mb-6 rounded-xl bg-red-50 px-4 py-3 text-red-700 dark:bg-red-900/30 dark:text-red-300">
          {error}
        </div>
      )}

      {inProgress.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-4 text-xl font-bold">In progress</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {inProgress.map((a) => (
              <Card key={a.id}>
                <h3 className="font-semibold">{a.title}</h3>
                <p className="mt-1 text-sm text-slate-500">{a.progress_message || a.status}</p>
                <p className="mt-1 text-xs text-slate-400">{a.sheet_count} sheets</p>
                <Link
                  href={`/config?albumId=${a.id}`}
                  className="mt-3 inline-block cursor-pointer text-sm font-medium text-teal-600 hover:underline"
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
          <h2 className="mb-4 text-xl font-bold">Completed</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {completed.map((a) => (
              <Card key={a.id}>
                <h3 className="font-semibold">{a.title}</h3>
                <p className="mt-1 text-xs text-slate-500">{a.sheet_count} sheets</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {a.output_pdf_url && (
                    <a
                      href={a.output_pdf_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="cursor-pointer rounded-lg bg-teal-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-teal-700"
                    >
                      Download PDF
                    </a>
                  )}
                  <Link
                    href={`/config?albumId=${a.id}`}
                    className="cursor-pointer rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium dark:border-slate-600 dark:text-slate-300"
                  >
                    Reopen for editing
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      {failed.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-4 text-xl font-bold">Failed</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {failed.map((a) => (
              <Card key={a.id} className="border-red-200 dark:border-red-900/50">
                <h3 className="font-semibold">{a.title}</h3>
                <p className="mt-1 text-sm text-red-600 dark:text-red-400">{a.status}</p>
                <Link
                  href={`/config?albumId=${a.id}`}
                  className="mt-3 inline-block cursor-pointer text-sm font-medium text-teal-600 hover:underline"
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
            No albums yet. Create your first album to get started.
          </p>
          <Link
            href="/config"
            className="mt-4 inline-block cursor-pointer font-medium text-teal-600 hover:underline"
          >
            Create album →
          </Link>
        </Card>
      )}
    </PageContainer>
  );
}

"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function Home() {
  useEffect(() => {
    if (typeof window !== "undefined" && localStorage.getItem("album_builder_token")) {
      window.location.href = "/dashboard";
    }
  }, []);

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,_rgba(13,148,136,0.22),_transparent_50%),radial-gradient(ellipse_at_bottom_right,_rgba(15,23,42,0.06),_transparent_45%)]" />
      <div className="relative mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-16 sm:px-8">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-teal-700 dark:text-teal-300">
          ATU + AGI
        </p>
        <h1 className="mt-3 max-w-2xl font-heading text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-6xl">
          Album Builder
        </h1>
        <p className="mt-4 max-w-xl text-lg text-slate-600 dark:text-slate-300">
          Register real faces, brief every PSD slot, polish photos before and after fill — then print.
        </p>
        <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:gap-4">
          <Link
            href="/login"
            className="inline-flex min-h-12 justify-center rounded-xl bg-teal-600 px-6 py-3.5 text-base font-semibold text-white shadow-md transition hover:scale-[1.02] hover:bg-teal-700"
          >
            Sign in
          </Link>
          <Link
            href="/signup"
            className="inline-flex min-h-12 justify-center rounded-xl border-2 border-slate-300 bg-white/80 px-6 py-3.5 text-base font-semibold text-slate-700 backdrop-blur transition hover:border-teal-500 dark:border-slate-600 dark:bg-slate-800/80 dark:text-slate-200"
          >
            Create account
          </Link>
        </div>
        <p className="mt-8 text-sm text-slate-500">
          <Link href="/config" className="underline hover:text-teal-600">
            Continue without account
          </Link>
        </p>
      </div>
    </div>
  );
}

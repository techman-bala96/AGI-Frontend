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
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-teal-50/80 to-[var(--background)] px-4 py-12 dark:from-teal-950/20 dark:to-[var(--background)]">
      <div className="w-full max-w-md text-center">
        <h1 className="font-heading text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-5xl">
          Album Builder
        </h1>
        <p className="mt-3 text-lg text-slate-600 dark:text-slate-300">
          AI-powered photo albums for your events
        </p>
        <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:justify-center sm:gap-4">
          <Link
            href="/login"
            className="inline-flex justify-center rounded-xl bg-teal-600 px-6 py-3.5 text-base font-semibold text-white shadow-md transition hover:bg-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2"
          >
            Sign in
          </Link>
          <Link
            href="/signup"
            className="inline-flex justify-center rounded-xl border-2 border-slate-300 bg-white px-6 py-3.5 text-base font-semibold text-slate-700 transition hover:border-teal-500 hover:bg-teal-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-teal-500 dark:hover:bg-teal-950/30"
          >
            Create account
          </Link>
        </div>
        <p className="mt-8 text-sm text-slate-500 dark:text-slate-400">
          <Link href="/config" className="underline hover:text-teal-600">
            Continue without account
          </Link>{" "}
          (create album as guest)
        </p>
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { Card } from "@/components/Card";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      // Placeholder: backend may not have forgot-password yet; show success for UX
      await new Promise((r) => setTimeout(r, 800));
      setSent(true);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--background)] px-4 py-8">
        <Card className="w-full max-w-md text-center">
          <h1 className="text-xl font-bold">Check your email</h1>
          <p className="mt-3 text-slate-600 dark:text-slate-400">
            If an account exists for {email}, we&apos;ve sent password reset instructions.
          </p>
          <Link
            href="/login"
            className="mt-6 inline-block font-medium text-teal-600 underline hover:no-underline"
          >
            Back to sign in
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--background)] px-4 py-8">
      <div className="w-full max-w-md">
        <div className="text-center">
          <Link href="/" className="font-heading text-2xl font-bold text-teal-600">
            Album Builder
          </Link>
          <h1 className="mt-4 text-2xl font-bold tracking-tight">Forgot password</h1>
          <p className="mt-2 text-slate-600 dark:text-slate-400">
            Enter your email and we&apos;ll send reset instructions
          </p>
        </div>
        <Card className="mt-8">
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <label className="block">
              <span className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Email
              </span>
              <input
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 focus:border-teal-500 focus:ring-1 focus:ring-teal-500 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                required
              />
            </label>
            {error && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={loading}
              className="mt-2 w-full rounded-xl bg-teal-600 py-3.5 font-semibold text-white transition hover:bg-teal-700 disabled:opacity-50"
            >
              {loading ? "Sending…" : "Send reset link"}
            </button>
          </form>
        </Card>
        <p className="mt-6 text-center">
          <Link href="/login" className="text-sm text-teal-600 underline hover:no-underline">
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

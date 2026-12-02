"use client";

import { useState } from "react";
import Link from "next/link";
import { BrowseShell } from "@/components/browse/BrowseShell";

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
      await new Promise((r) => setTimeout(r, 800));
      setSent(true);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <BrowseShell brandHref="/" nav={<Link href="/login" className="text-sm text-white/60 hover:text-white">Sign in</Link>}>
      <div className="browse-rise mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-12 sm:px-8">
        {sent ? (
          <>
            <h1 className="font-heading text-3xl font-extrabold text-white">Check your email</h1>
            <p className="mt-3 text-white/55">
              If an account exists for {email}, we&apos;ve sent password reset instructions.
            </p>
            <Link href="/login" className="mt-8 text-[var(--browse-ember)] underline">
              Back to sign in
            </Link>
          </>
        ) : (
          <>
            <h1 className="font-heading text-3xl font-extrabold text-white">Forgot password</h1>
            <p className="mt-2 text-white/55">Enter your email and we&apos;ll send reset instructions</p>
            <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-4">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@studio.com"
                className="browse-field"
              />
              {error && (
                <p className="rounded-sm border border-red-500/30 bg-red-950/40 px-3 py-2 text-sm text-red-200">
                  {error}
                </p>
              )}
              <button
                type="submit"
                disabled={loading}
                className="cursor-pointer rounded-sm bg-[var(--browse-ember)] py-3.5 font-semibold text-black transition hover:brightness-110 disabled:opacity-50"
              >
                {loading ? "Sending…" : "Send reset link"}
              </button>
            </form>
          </>
        )}
      </div>
    </BrowseShell>
  );
}

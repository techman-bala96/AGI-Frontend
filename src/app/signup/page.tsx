"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { register } from "@/lib/api";
import { BrowseShell } from "@/components/browse/BrowseShell";

const PASSWORD_MIN = 8;
const PASSWORD_RULES = "At least 8 characters; include letters and numbers for strength.";

export default function SignupPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function validatePassword(p: string): boolean {
    return p.length >= PASSWORD_MIN && /[a-zA-Z]/.test(p) && /\d/.test(p);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!email.trim()) {
      setError("Please enter your email.");
      return;
    }
    if (password.length < PASSWORD_MIN) {
      setError(`Password must be at least ${PASSWORD_MIN} characters.`);
      return;
    }
    if (!validatePassword(password)) {
      setError("Use a stronger password: letters and numbers.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      await register({
        email: email.trim(),
        password,
        full_name: fullName.trim() || undefined,
      });
      const { login } = await import("@/lib/api");
      const { access_token } = await login(email.trim(), password);
      localStorage.setItem("album_builder_token", access_token);
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <BrowseShell
      brandHref="/"
      nav={
        <Link href="/login" className="text-sm font-medium text-white/60 hover:text-white">
          Sign in
        </Link>
      }
    >
      <div className="browse-rise mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-12 sm:px-8">
        <h1 className="font-heading text-3xl font-extrabold text-white sm:text-4xl">Join</h1>
        <p className="mt-2 text-white/55">Create your studio shelf</p>
        <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-4">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-white/40">
              Full name
            </span>
            <input
              type="text"
              autoComplete="name"
              placeholder="Studio name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="browse-field"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-white/40">
              Email
            </span>
            <input
              type="email"
              autoComplete="email"
              placeholder="you@studio.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="browse-field"
              required
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-white/40">
              Password
            </span>
            <input
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="browse-field"
              required
              minLength={PASSWORD_MIN}
            />
            <p className="mt-1 text-xs text-white/35">{PASSWORD_RULES}</p>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-white/40">
              Confirm password
            </span>
            <input
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="browse-field"
              required
            />
          </label>
          {error && (
            <p className="rounded-sm border border-red-500/30 bg-red-950/40 px-3 py-2 text-sm text-red-200">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={loading}
            className="mt-2 cursor-pointer rounded-sm bg-[var(--browse-ember)] py-3.5 font-semibold text-black transition hover:brightness-110 disabled:opacity-50"
          >
            {loading ? "Creating…" : "Create account"}
          </button>
        </form>
      </div>
    </BrowseShell>
  );
}

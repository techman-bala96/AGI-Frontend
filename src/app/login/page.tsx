"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { login } from "@/lib/api";
import { Lockup } from "@/components/thoranam/Mark";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const secureHost = process.env.NEXT_PUBLIC_SECURE_HOST === "1";

  useEffect(() => {
    const ended = new URLSearchParams(window.location.search).get("ended");
    if (ended) setError(ended.startsWith("Session ended") ? `${ended}. Please sign in again.` : "Please sign in to continue.");
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const { access_token } = await login(email.trim(), password);
      localStorage.setItem("album_builder_token", access_token);
      router.push("/dashboard");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Sign in failed";
      if (secureHost && msg === "Access restricted") {
        router.push("/restricted");
        return;
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="c-auth">
      <main className="c-auth-card">
        <Lockup href="/" />
        <h1 className="h">Welcome back</h1>
        <p className="c-lede">Sign in to continue your albums.</p>
        <form onSubmit={onSubmit}>
          <label>Email<input className="c-input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          <label>Password<input className="c-input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} /></label>
          {error ? <p className="c-note err" role="alert">{error}</p> : null}
          <button className="c-btn solid" type="submit" disabled={loading}>{loading ? "Signing in…" : "Sign in"}</button>
        </form>
        {secureHost ? null : <p className="alt">New here? <a href="/signup">Create an account</a> · <a href="/forgot-password">Forgot password</a></p>}
        {secureHost ? (
          <p className="secure-notice" role="note">
            <strong>Confidential test build — do not copy or share.</strong> Access is limited to invited testers. Every
            sign-in, page view and action is recorded with device details, and screens carry your account watermark.
          </p>
        ) : null}
      </main>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { login } from "@/lib/api";
import { FannedSheets } from "@/components/thoranam/Mark";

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
    <div className="app" style={{ gridTemplateColumns: "1fr" }}>
      <main className="page" style={{ maxWidth: 460, margin: "8vh auto" }}>
        <div className="lockup" style={{ marginBottom: 28 }}>
          <span className="mark"><FannedSheets /></span>
          <span className="wm">Album Generation<br /><i>Intelligence</i></span>
        </div>
        <div className="kicker">Sign in</div>
        <h1 className="h" style={{ fontSize: 56 }}>Welcome back.</h1>
        <form onSubmit={onSubmit} className="card pad" style={{ display: "grid", gap: 12 }}>
          <label>Email<input className="input" style={{ width: "100%", color: "var(--paper)" }} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          <label>Password<input className="input" style={{ width: "100%", color: "var(--paper)" }} type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} /></label>
          {error ? <p className="note">{error}</p> : null}
          <button className="btn primary" type="submit" disabled={loading}><span>{loading ? "Signing in…" : "Enter the studio"}</span></button>
          {secureHost ? null : <a href="/signup" className="muted">Create an account</a>}
        </form>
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

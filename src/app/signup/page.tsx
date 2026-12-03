"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { login, register } from "@/lib/api";
import { FannedSheets } from "@/components/thoranam/Mark";

export default function SignupPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await register({ email: email.trim(), password, full_name: fullName, role: "DESIGNER" });
      const { access_token } = await login(email.trim(), password);
      localStorage.setItem("album_builder_token", access_token);
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the account");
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
        <h1 className="h" style={{ fontSize: 56 }}>Create your studio.</h1>
        <form onSubmit={onSubmit} className="card pad" style={{ display: "grid", gap: 12 }}>
          <label>Name<input className="input" style={{ width: "100%", color: "var(--paper)" }} value={fullName} onChange={(e) => setFullName(e.target.value)} /></label>
          <label>Email<input className="input" style={{ width: "100%", color: "var(--paper)" }} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          <label>Password<input className="input" style={{ width: "100%", color: "var(--paper)" }} type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} /></label>
          {error ? <p className="note">{error}</p> : null}
          <button className="btn primary" type="submit" disabled={loading}><span>{loading ? "Creating…" : "Create account"}</span></button>
          <a href="/login" className="muted">Already have an account</a>
        </form>
      </main>
    </div>
  );
}

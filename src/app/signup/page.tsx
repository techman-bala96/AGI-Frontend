"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { login, register } from "@/lib/api";
import { Lockup } from "@/components/thoranam/Mark";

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
    <div className="c-auth">
      <main className="c-auth-card">
        <Lockup href="/" />
        <h1 className="h">Create your studio</h1>
        <p className="c-lede">One account for your templates and albums.</p>
        <form onSubmit={onSubmit}>
          <label>Name<input className="c-input" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} /></label>
          <label>Email<input className="c-input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          <label>Password<input className="c-input" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} /></label>
          {error ? <p className="c-note err" role="alert">{error}</p> : null}
          <button className="c-btn solid" type="submit" disabled={loading}>{loading ? "Creating…" : "Create account"}</button>
        </form>
        <p className="alt">Already have an account? <a href="/login">Sign in</a></p>
      </main>
    </div>
  );
}

"use client";

import { Lockup } from "@/components/thoranam/Mark";

export default function ForgotPasswordPage() {
  return (
    <div className="c-auth">
      <main className="c-auth-card">
        <Lockup href="/" />
        <h1 className="h">Reset your password</h1>
        <p className="c-lede">Password reset is not available yet. Sign in with your existing account, or create a new one.</p>
        <div className="c-actions" style={{ marginTop: 24 }}><a className="c-btn solid" href="/login">Back to sign in</a><a className="c-btn" href="/signup">Create an account</a></div>
      </main>
    </div>
  );
}

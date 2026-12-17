import { Lockup } from "@/components/thoranam/Mark";

export const metadata = { title: "Access restricted · Album Generation Intelligence" };

export default function RestrictedPage() {
  return (
    <div className="c-auth">
      <main className="c-auth-card">
        <Lockup href="/" />
        <h1 className="h">Access restricted</h1>
        <p className="c-lede">This build is open only to invited testers. Sign in with the email address your invitation was sent to.</p>
        <p style={{ marginTop: 24 }}><a className="c-btn solid" href="/login" style={{ width: "100%" }}>Back to sign in</a></p>
      </main>
    </div>
  );
}

import { FannedSheets } from "@/components/thoranam/Mark";

export const metadata = { title: "Access restricted · Album Generation Intelligence" };

export default function RestrictedPage() {
  return (
    <div className="app" style={{ gridTemplateColumns: "1fr" }}>
      <main className="page" style={{ maxWidth: 520, margin: "12vh auto", textAlign: "center" }}>
        <div className="lockup" style={{ marginBottom: 28, justifyContent: "center" }}>
          <span className="mark"><FannedSheets /></span>
          <span className="wm">Album Generation<br /><i>Intelligence</i></span>
        </div>
        <h1 className="h" style={{ fontSize: 48 }}>Access restricted</h1>
        <p className="muted" style={{ marginTop: 12 }}>
          This confidential test build is open only to invited testers. If you were invited, sign in with the email
          address the invitation was sent to.
        </p>
        <p style={{ marginTop: 24 }}><a className="btn" href="/login"><span>Back to sign in</span></a></p>
      </main>
    </div>
  );
}

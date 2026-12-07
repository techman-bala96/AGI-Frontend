export const metadata = { title: "Not found · Album Generation Intelligence" };

export default function NotFound() {
  return (
    <div className="app" style={{ gridTemplateColumns: "1fr" }}>
      <main className="page" style={{ maxWidth: 520, margin: "14vh auto", textAlign: "center" }}>
        <h1 className="h" style={{ fontSize: 44 }}>Page not found</h1>
        <p className="muted" style={{ marginTop: 12 }}>This page does not exist.</p>
        <p style={{ marginTop: 24 }}><a className="btn" href="/dashboard"><span>Go to the studio</span></a></p>
      </main>
    </div>
  );
}

export const metadata = { title: "Not found · Album Generation Intelligence" };

export default function NotFound() {
  return (
    <div className="c-auth">
      <main className="c-auth-card" style={{ textAlign: "center" }}>
        <h1 className="h" style={{ marginTop: 0 }}>Page not found</h1>
        <p className="c-lede" style={{ margin: "8px auto 0" }}>This page does not exist.</p>
        <p style={{ marginTop: 24 }}><a className="c-btn solid" href="/dashboard" style={{ width: "100%" }}>Go to your albums</a></p>
      </main>
    </div>
  );
}

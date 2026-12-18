"use client";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#14110F", color: "#F4EDE4", fontFamily: "system-ui, sans-serif" }}>
        <main style={{ textAlign: "center", padding: 32 }}>
          <h1 style={{ fontWeight: 500 }}>Something went wrong</h1>
          <p style={{ opacity: 0.7 }}>Please try again.</p>
          <button type="button" onClick={() => reset()} style={{ marginTop: 16, padding: "8px 16px" }}>Try again</button>
        </main>
      </body>
    </html>
  );
}

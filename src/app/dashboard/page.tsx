"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FlowShell } from "@/components/thoranam/FlowShell";
import { dashboardCompleted, dashboardInProgress, me } from "@/lib/api";
import { FLOW, hrefFor } from "@/lib/flow";
import { ADMIN_STEPS } from "@/components/thoranam/AdminShell";

const STATUS: Record<string, string> = {
  DRAFT: "Draft",
  CONFIGURING: "Started",
  CONFIGURING_TEMPLATE_SELECTED: "Template chosen",
  CONFIGURING_BACKGROUND_SELECTED: "Template chosen",
  READY_FOR_UPLOAD: "Ready for photos",
  PROCESSING: "Filling",
  AUTO_FILLED: "Filled",
  REVIEW: "In review",
  RENDERING: "Exporting",
  COMPLETED: "Exported",
  FAILED: "Needs attention",
};

function statusLabel(status: string) {
  const key = (status || "").toUpperCase();
  if (STATUS[key]) return STATUS[key];
  const words = key.replace(/^CONFIGURING_/, "").toLowerCase().replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

type Row = { id: number; title: string; status: string; sheet_count: number };

export default function Dashboard() {
  const router = useRouter();
  const [albums, setAlbums] = useState<Row[] | null>(null);
  const [admin, setAdmin] = useState(false);

  useEffect(() => {
    Promise.all([dashboardInProgress().catch(() => []), dashboardCompleted().catch(() => [])])
      .then(([a, b]) => setAlbums([...a, ...b] as Row[]))
      .catch(() => setAlbums([]));
    me().then((u) => setAdmin(u.role === "ADMIN")).catch(() => setAdmin(false));
  }, []);

  return (
    <FlowShell step="studio" headline="Albums" lede="Start a new album or continue one in progress.">
      <div className="c-actions" style={{ marginBottom: 24 }}>
        <button className="c-btn solid" type="button" data-testid="new-album" onClick={() => router.push("/events")}>New album</button>
        <button className="c-btn" type="button" onClick={() => router.push("/video-studio")}>Video Studio</button>
        <button className="c-btn" type="button" onClick={() => router.push("/template-editor")}>Create a template</button>
        {admin ? <button className="c-btn" type="button" onClick={() => router.push("/admin/template-sets/new")}>Upload template set</button> : null}
      </div>

      <div className="c-split" style={{ gridTemplateColumns: "minmax(0,1fr) 380px" }}>
        <section className="c-card">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <h2 style={{ margin: 0 }}>Your albums</h2>
            {albums && albums.length > 0 ? (
              <button className="c-btn sm" type="button" onClick={() => router.push("/events")}>+ New album</button>
            ) : null}
          </div>
          {albums === null ? <p className="sub">Loading…</p> : albums.length === 0 ? (
            <div style={{ marginTop: 8 }}>
              <p className="sub" style={{ margin: "0 0 12px" }}>No albums yet. Start your first album and choose the event as you go.</p>
              <button className="c-btn solid" type="button" data-testid="new-album-empty" onClick={() => router.push("/events")}>New album</button>
            </div>
          ) : (
            <ul className="c-list" style={{ marginTop: 12 }}>
              {albums.map((a) => (
                <li key={a.id}>
                  <span className="grow">{a.title || "Untitled album"}</span>
                  <span className="c-tag">{statusLabel(a.status)}</span>
                  <a className="c-btn sm" href={hrefFor("templates", a.id)}>Open</a>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="c-card" data-testid="flow-overview">
          <h2>How it works</h2>
          <p className="sub">Templates are set up once, then every album follows eight steps.</p>
          <h3 className="c-section-title">Template setup</h3>
          <ol style={{ margin: "0 0 16px", paddingLeft: 18, color: "var(--muted)", fontSize: 13.5, lineHeight: 1.8 }}>
            {ADMIN_STEPS.map((s) => <li key={s}>{s}</li>)}
          </ol>
          <h3 className="c-section-title">Album</h3>
          <ol style={{ margin: 0, paddingLeft: 18, color: "var(--muted)", fontSize: 13.5, lineHeight: 1.8 }}>
            {FLOW.map((s) => <li key={s.id}>{s.label}</li>)}
          </ol>
        </section>
      </div>
    </FlowShell>
  );
}

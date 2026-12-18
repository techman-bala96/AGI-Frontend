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

type AlbumSizeOption = {
  id: "15x28" | "12x36" | "12x30";
  label: string;
  subtitle: string;
  badge: string;
  ready: boolean;
};

const ALBUM_SIZES: AlbumSizeOption[] = [
  {
    id: "15x28",
    label: "15 × 28 in",
    subtitle: "Master Wedding Pack · 38 slots",
    badge: "5 Master Templates · Ready",
    ready: true,
  },
  {
    id: "12x36",
    label: "12 × 36 in",
    subtitle: "Panoramic layflat spread",
    badge: "Custom PSD Ready",
    ready: false,
  },
  {
    id: "12x30",
    label: "12 × 30 in",
    subtitle: "Classic studio spread",
    badge: "Custom PSD Ready",
    ready: false,
  },
];

const STUDIO_EVENTS = [
  { slug: "wedding", label: "Wedding" },
  { slug: "reception", label: "Reception" },
  { slug: "engagement", label: "Engagement" },
  { slug: "birthday", label: "Birthday" },
  { slug: "family", label: "Family" },
] as const;

export default function Dashboard() {
  const router = useRouter();
  const [albums, setAlbums] = useState<Row[] | null>(null);
  const [admin, setAdmin] = useState(false);
  const [selectedSize, setSelectedSize] = useState<AlbumSizeOption["id"]>("15x28");
  const [selectedEvent, setSelectedEvent] = useState<string>("wedding");

  useEffect(() => {
    Promise.all([dashboardInProgress().catch(() => []), dashboardCompleted().catch(() => [])])
      .then(([a, b]) => setAlbums([...a, ...b] as Row[]))
      .catch(() => setAlbums([]));
    me().then((u) => setAdmin(u.role === "ADMIN")).catch(() => setAdmin(false));
  }, []);

  const isMasterReady = selectedSize === "15x28" && selectedEvent === "wedding";
  const selectedSizeObj = ALBUM_SIZES.find((s) => s.id === selectedSize) || ALBUM_SIZES[0];
  const selectedEventObj = STUDIO_EVENTS.find((e) => e.slug === selectedEvent) || STUDIO_EVENTS[0];

  return (
    <FlowShell step="studio" headline="Albums" lede="Start a new album or continue one in progress.">
      <div className="c-actions" style={{ marginBottom: 24 }}>
        <button className="c-btn solid" type="button" onClick={() => router.push(`/events?event=${selectedEvent}&size=${selectedSize}`)}>New album</button>
        <button className="c-btn" type="button" onClick={() => router.push("/video-studio")}>Video Studio</button>
        <button className="c-btn" type="button" onClick={() => router.push("/template-editor")}>Create a template</button>
        {admin ? <button className="c-btn" type="button" onClick={() => router.push("/admin/template-sets/new")}>Upload template set</button> : null}
      </div>

      <section className="c-card" data-testid="album-format-selector" style={{ marginBottom: 24 }}>
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
          <div>
            <h2 style={{ marginBottom: 4 }}>Album Format &amp; Event</h2>
            <p className="sub" style={{ margin: 0 }}>
              Choose your spread size and occasion. Start immediately with the 15 × 28 Master Wedding Pack or bring your studio&apos;s own PSD spreads.
            </p>
          </div>
          <span className="c-tag ok">5 Master Templates · 38 Slots</span>
        </div>

        <div className="c-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 12, marginBottom: 16 }}>
          {ALBUM_SIZES.map((sz) => {
            const active = selectedSize === sz.id;
            return (
              <button
                key={sz.id}
                type="button"
                className={"c-tile" + (active ? " on" : "")}
                onClick={() => setSelectedSize(sz.id)}
                style={{ textAlign: "left", display: "flex", flexDirection: "column", gap: 6 }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, width: "100%" }}>
                  <b>{sz.label}</b>
                  <span className={"c-tag" + (sz.ready ? " ok" : "")} style={{ fontSize: 11 }}>{sz.badge}</span>
                </div>
                <small>{sz.subtitle}</small>
              </button>
            );
          })}
        </div>

        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: "var(--muted)", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.05em" }}>
            Event Type
          </div>
          <div className="c-chips" role="group" aria-label="Album event type">
            {STUDIO_EVENTS.map((ev) => (
              <button
                key={ev.slug}
                type="button"
                className={"c-chip" + (selectedEvent === ev.slug ? " on" : "")}
                onClick={() => setSelectedEvent(ev.slug)}
              >
                {ev.label}
              </button>
            ))}
          </div>
        </div>

        {isMasterReady ? (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", paddingTop: 12, borderTop: "1px solid var(--line)" }}>
            <span style={{ fontSize: 13.5, color: "var(--muted)" }}>
              Ready to design with the <b>15 × 28 Master Wedding Pack</b> (5 master spreads · 38 calibrated slots).
            </span>
            <button
              type="button"
              className="c-btn solid"
              onClick={() => router.push("/events?event=wedding&size=15x28")}
            >
              Start 15 × 28 Wedding Album
            </button>
          </div>
        ) : (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", paddingTop: 12, borderTop: "1px solid var(--line)" }}>
            <span style={{ fontSize: 13.5, color: "var(--muted)" }}>
              <b>{selectedSizeObj.label} · {selectedEventObj.label}</b> uses your studio&apos;s own layered <code>.psd</code> templates, or switch to the ready 15 × 28 Master Wedding Pack.
            </span>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                className="c-btn solid"
                onClick={() => router.push(`/admin/template-sets/new?size=${selectedSize}&event=${selectedEvent}`)}
              >
                Upload {selectedSizeObj.label} PSD Templates
              </button>
              <button
                type="button"
                className="c-btn ghost"
                onClick={() => {
                  setSelectedSize("15x28");
                  setSelectedEvent("wedding");
                }}
              >
                Use 15 × 28 Master Pack
              </button>
            </div>
          </div>
        )}
      </section>

      <div className="c-split" style={{ gridTemplateColumns: "minmax(0,1fr) 380px" }}>
        <section className="c-card">
          <h2>Your albums</h2>
          {albums === null ? <p className="sub">Loading…</p> : albums.length === 0 ? <p className="sub" style={{ margin: 0 }}>No albums yet.</p> : (
            <ul className="c-list">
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

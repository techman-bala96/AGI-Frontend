"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FlowShell } from "@/components/thoranam/FlowShell";
import { dashboardCompleted, dashboardFailed, dashboardInProgress, listAlbumImages, listFootage, listIdentities, mediaUrl } from "@/lib/api";
import { FLOW, hrefFor } from "@/lib/flow";

type Row = { id: number; title: string; status: string; sheet_count: number; progress_message?: string; output_pdf_url?: string };

export default function DashboardPage() {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ faces: 0, photos: 0, clips: 0 });
  const [previews, setPreviews] = useState<string[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const [ip, done, failed] = await Promise.all([dashboardInProgress(), dashboardCompleted(), dashboardFailed()]);
        const all = [...ip, ...done, ...failed];
        setRows(all);
        const first = all[0];
        if (first) {
          const [faces, photos, clips] = await Promise.all([
            listIdentities(first.id).catch(() => []),
            listAlbumImages(first.id).catch(() => []),
            listFootage(first.id).catch(() => []),
          ]);
          setStats({ faces: faces.length, photos: photos.length, clips: clips.length });
          setPreviews(photos.map((photo) => mediaUrl(photo.preview_url)).filter(Boolean).slice(0, 3));
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not load the studio");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const active = rows[0];

  return (
    <FlowShell
      step="studio"
      albumId={active ? String(active.id) : null}
      kicker="Studio"
      headline="One studio for *every* Indian event — album and film."
      lede="Pick the event, register the faces, choose a real template from the catalog, then finish the album and the footage film in the same place."
    >
      <div className="hero-cta" style={{ marginTop: -8 }}>
        <button className="btn primary" type="button" onClick={() => router.push("/events")}>
          <span>Start a new event</span>
        </button>
        {active ? (
          <button className="btn" type="button" onClick={() => router.push(hrefFor("events", active.id))}>
            Resume {active.title}
          </button>
        ) : null}
      </div>
      {loading ? <div className="state loading-state"><span>Opening the studio</span></div> : null}
      {error ? <div className="note state" style={{ marginTop: 16 }}><b>The studio could not load.</b><span>{error}</span></div> : null}
      {!loading && !error ? (
        <section className="table-scene album-stage" aria-label="Album overview">
          <div className="bound">
            <div className="cover-leaf">
              <p>Album</p>
              <h2>{active?.title || "Untitled"}</h2>
              <span>{active ? `${active.sheet_count} sheets` : "No album open"}</span>
            </div>
            <div className="open-leaf" style={{ gridTemplateColumns: `repeat(${Math.max(previews.length, 1)}, minmax(0, 1fr))` }}>
              {previews.length ? previews.map((src) => <img key={src} src={src} alt="" />) : <div className="state empty-state"><b>No photographs yet</b><span>Upload the shoot and the book will open here.</span></div>}
              <i className="paper-fold" />
            </div>
          </div>
        </section>
      ) : null}
      <section className="sec bento">
        <div className="card pad b-m tilt rv">
          <div className="sheen" />
          <div className="kicker" style={{ color: "var(--muted)" }}>In the studio</div>
          <div className="stat" style={{ marginTop: 12 }}>
            <b>{loading ? "…" : rows.length}</b>
            <span>albums from your account</span>
          </div>
        </div>
        <div className="card pad b-s tilt rv" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <div className="sheen" />
          <div className="stat"><b>{stats.faces}</b><span>faces registered</span></div>
          <div className="stat"><b>{stats.photos}</b><span>album photos</span></div>
          <div className="stat"><b>{stats.clips}</b><span>footage clips</span></div>
          <div className="stat"><b>{active?.sheet_count ?? 0}</b><span>sheets on the open album</span></div>
        </div>
      </section>
      <section className="sec">
        <div className="sec-h"><h2 className="h2">The flow</h2><span className="muted mono" style={{ fontSize: 12 }}>{FLOW.length} steps · one studio</span></div>
        <div className="flowline">
          {FLOW.map((s, i) => (
            <a key={s.id} className="rv" href={hrefFor(s.id, active?.id)}>
              <b>{String(i + 1).padStart(2, "0")}</b>
              <span>{s.label}</span>
            </a>
          ))}
        </div>
      </section>
      <section className="sec">
        <div className="sec-h"><h2 className="h2">Your events</h2></div>
        {loading ? <div className="state loading-state"><span>Gathering your events</span></div> : rows.length === 0 ? (
          <div className="state empty-state"><b>No albums yet</b><span>Start an event. The catalog offers the templates that exist for it.</span></div>
        ) : (
          <div className="recent">
            {rows.map((a) => (
              <button key={a.id} className="card tilt rv" type="button" onClick={() => router.push(hrefFor("events", a.id))} style={{ textAlign: "left" }}>
                <div className="body">
                  <span className="chip">{a.status}</span>
                  <div style={{ marginTop: 8, fontWeight: 600 }}>{a.title}</div>
                  <p className="muted" style={{ margin: "6px 0 0" }}>{a.sheet_count} sheets{a.progress_message ? ` · ${a.progress_message}` : ""}</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </FlowShell>
  );
}

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FlowShell } from "@/components/thoranam/FlowShell";
import { dashboardCompleted, dashboardFailed, dashboardInProgress, listAlbumImages, listAlbumSheets, listFootage, listIdentities, mediaUrl } from "@/lib/api";
import { FLOW, hrefFor } from "@/lib/flow";
import { albumStatus } from "@/lib/status";

type Row = { id: number; title: string; status: string; sheet_count: number; progress_message?: string; output_pdf_url?: string };

function coverFor(title: string) {
  const t = title.toLowerCase();
  const hit = ["reception", "engagement", "baby-shower", "valaikappu", "birthday", "corporate", "maternity", "retirement", "upanayanam", "housewarming", "anniversary", "annaprasanam"]
    .find((slug) => t.includes(slug.replace("-", " ")));
  return `/covers/${hit || "wedding"}.jpg`;
}

export default function DashboardPage() {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ faces: 0, photos: 0, clips: 0, filled: 0, windows: 0 });
  const [previews, setPreviews] = useState<string[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const [ip, done, failed] = await Promise.all([dashboardInProgress(), dashboardCompleted(), dashboardFailed()]);
        const all = [...ip, ...done, ...failed];
        setRows(all);
        const first = all[0];
        if (first) {
          const [faces, photos, clips, sheets] = await Promise.all([
            listIdentities(first.id).catch(() => []),
            listAlbumImages(first.id).catch(() => []),
            listFootage(first.id).catch(() => []),
            listAlbumSheets(first.id).catch(() => []),
          ]);
          const slots = sheets.flatMap((sheet) => sheet.slots);
          setStats({ faces: faces.length, photos: photos.length, clips: clips.length, filled: slots.filter((slot) => slot.preview_url).length, windows: slots.length });
          setPreviews(photos.map((photo) => mediaUrl(photo.preview_url)).filter(Boolean).slice(0, 5));
        }
      } catch (e) {
        const raw = e instanceof Error ? e.message : "";
        setError(/failed to fetch|network|aborted/i.test(raw) ? "The studio could not reach the server. Check the connection and reload." : "Your albums could not be loaded. Reload to try again.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const active = rows[0];
  const open = stats.windows - stats.filled;
  const reported = albumStatus(active?.status);
  // An album that still has empty windows is not ready, whatever the job state says.
  const status = open > 0 && ["ok", "bad"].includes(reported.tone)
    ? { label: "Needs photos", tone: "warn" as const, detail: `${open} of ${stats.windows} windows still need a photo. Open the review to place them.` }
    : reported;
  const pct = stats.windows ? Math.round((stats.filled / stats.windows) * 100) : 0;

  return (
    <FlowShell
      step="studio"
      albumId={active ? String(active.id) : null}
      kicker="Studio"
      headline="One studio for *every* Indian event, album and film."
      lede="Pick the event, register the faces, choose a template from the catalog, then finish the album and the event film in the same place."
    >
      <div className="dash-cta">
        <button className="btn primary" type="button" onClick={() => router.push("/events")}><span>Start a new event</span></button>
        {active ? (
          <button className="btn" type="button" onClick={() => router.push(hrefFor("template", active.id))}>Resume {active.title}</button>
        ) : null}
      </div>

      {error ? <div className="state state-error" role="alert" style={{ marginTop: 18 }}><b>The studio could not load</b><span>{error}</span></div> : null}
      {loading ? <div className="state loading-state dash-skel" aria-busy="true"><span>Opening the studio</span></div> : null}

      {!loading && !error && active ? (
        <section className="dash-open" aria-label="Open album">
          <div className="dash-photos">
            {(previews.length ? previews : [coverFor(active.title)]).map((src, index) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={src} src={src} alt="" className={index === 0 ? "lead" : ""} />
            ))}
          </div>
          <div className="dash-info">
            <span className="rs-label">Open album</span>
            <h2>{active.title}</h2>
            <span className={`pill tone-${status.tone}`}>{status.label}</span>
            <p>{status.detail}</p>
            <div className="dash-meter" aria-label={`${stats.filled} of ${stats.windows} windows filled`}>
              <div><b>{stats.filled}</b><span> / {stats.windows} windows filled</span></div>
              <i><em style={{ width: `${pct}%` }} /></i>
            </div>
            <dl className="dash-stats">
              <div><dt>Faces</dt><dd>{stats.faces}</dd></div>
              <div><dt>Photos</dt><dd>{stats.photos}</dd></div>
              <div><dt>Clips</dt><dd>{stats.clips}</dd></div>
              <div><dt>Sheets</dt><dd>{active.sheet_count}</dd></div>
            </dl>
          </div>
        </section>
      ) : null}

      {!loading && !error && !active ? (
        <section className="dash-open empty">
          <div className="dash-photos">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/covers/wedding.jpg" alt="" className="lead" />
          </div>
          <div className="dash-info">
            <span className="rs-label">Your first album</span>
            <h2>Nothing open yet</h2>
            <p>Start an event. The catalog offers the spreads made for it, and the studio places the photos.</p>
          </div>
        </section>
      ) : null}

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
        <div className="sec-h"><h2 className="h2">Your events</h2><span className="muted mono" style={{ fontSize: 12 }}>{rows.length} {rows.length === 1 ? "album" : "albums"}</span></div>
        {loading ? <div className="state loading-state"><span>Gathering your events</span></div> : rows.length === 0 ? (
          <div className="state empty-state"><b>No albums yet</b><span>Start an event. The catalog offers the templates that exist for it.</span></div>
        ) : (
          <div className="dash-albums">
            {rows.map((a) => {
              const s = a.id === active?.id ? status : albumStatus(a.status);
              const src = a.id === active?.id && previews[0] ? previews[0] : coverFor(a.title);
              return (
                <button key={a.id} className="dash-album" type="button" onClick={() => router.push(hrefFor(a.status === "FAILED" || a.status === "AUTO_FILLED" ? "template" : "events", a.id))}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt="" />
                  <div>
                    <span className={`pill tone-${s.tone}`}>{s.label}</span>
                    <b>{a.title}</b>
                    <small>{a.sheet_count} sheets</small>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </FlowShell>
  );
}

"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { FlowShell } from "@/components/thoranam/FlowShell";
import {
  getAlbum,
  listAlbumSheets,
  listFilmJobs,
  listFootage,
  getFilm,
  listRenderJobs,
  listSongs,
  triggerRender,
} from "@/lib/api";

function humanStatus(raw: string) {
  const known: Record<string, string> = {
    CONFIGURING: "Setting up",
    CONFIGURING_TEMPLATE_SELECTED: "Template selected",
    READY_FOR_AUTO_FILL: "Ready to fill",
    AUTO_FILL_RUNNING: "Filling spreads",
    AUTO_FILLED: "Spreads filled",
    RENDER_RUNNING: "Rendering",
    READY: "Ready",
    FAILED: "Needs attention",
  };
  if (!raw) return "Not rendered";
  return known[raw] || raw.replaceAll("_", " ").toLowerCase();
}

function ExportInner() {
  const albumId = useSearchParams().get("albumId");
  const [pdf, setPdf] = useState<string | null>(null);
  const [film, setFilm] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [checks, setChecks] = useState<Array<{ ok: boolean; label: string }>>([]);
  const [error, setError] = useState("");
  const [filmLine, setFilmLine] = useState("Rendered on the video step from the footage and songs you uploaded.");
  const [album, setAlbum] = useState<Record<string, unknown> | null>(null);

  async function refresh() {
    if (!albumId) return;
    const id = Number(albumId);
    const [a, sheets, clips, songs, jobs, films, filmEdit] = await Promise.all([
      getAlbum(id),
      listAlbumSheets(id).catch(() => []),
      listFootage(id).catch(() => []),
      listSongs(id).catch(() => []),
      listRenderJobs(id).catch(() => []),
      listFilmJobs(id).catch(() => []),
      getFilm(id).catch(() => null),
    ]);
    setAlbum(a);
    const slots = sheets.flatMap((s) => s.slots);
    const filled = slots.filter((s) => s.image_id || s.preview_url).length;
    setChecks([
      { ok: sheets.length > 0, label: `${sheets.length} sheets from the selected template` },
      { ok: slots.length > 0 && filled === slots.length, label: `${filled} of ${slots.length} photo windows are filled` },
      { ok: true, label: "Print lock is 300 dpi and 16-bit RGB" },
      { ok: clips.length === 0 || Boolean(films.some((j) => j.status === "COMPLETED")), label: clips.length ? `${clips.length} footage clips uploaded` : "No footage uploaded" },
      { ok: songs.length > 0 || Boolean(filmEdit?.music_id), label: songs.length ? `${songs.length} songs uploaded` : filmEdit?.music_id ? "In-app music bed is in use" : "No songs uploaded" },
    ]);
    setFilmLine(
      filmEdit?.music_id
        ? "Rendered on the video step from the footage you uploaded, with the in-app music bed."
        : "Rendered on the video step from the footage and songs you uploaded.",
    );
    const ready = [...jobs].reverse().find((j) => j.status === "COMPLETED" && j.output_pdf_url);
    setPdf(ready?.output_pdf_url || null);
    const movie = [...films].reverse().find((j) => j.status === "COMPLETED" && j.output_url);
    setFilm(movie?.output_url || null);
    setStatus(String(a.status || ""));
  }

  useEffect(() => {
    let cancel = false;
    (async () => {
      try {
        await refresh();
      } catch (e) {
        if (!cancel) setError(e instanceof Error ? e.message : "Could not load export");
      }
    })();
    return () => { cancel = true; };
    // refresh reads albumId from the closure on purpose
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [albumId]);

  async function renderPdf() {
    if (!albumId) return;
    setError("");
    const job = await triggerRender(Number(albumId));
    setStatus(`Rendering print files · job ${job.job_id}`);
    for (let i = 0; i < 30; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      const jobs = await listRenderJobs(Number(albumId));
      const mine = jobs.find((j) => j.id === job.job_id);
      if (mine?.status === "COMPLETED") {
        setPdf(mine.output_pdf_url || null);
        setStatus("Print files ready");
        await refresh();
        return;
      }
      if (mine?.status === "FAILED") {
        setError(mine.error_message || "Print render failed");
        return;
      }
    }
  }

  return (
    <FlowShell
      step="export"
      albumId={albumId}
      kicker="Step 11 · Export"
      headline="Deliver the *album* and the film."
      lede="Print files use the photos you placed and the edits you saved. The film link is the render made from uploaded footage."
      meta={status || "Not rendered"}
    >
      {error ? <div className="note" style={{ marginBottom: 12 }}>{error}</div> : null}
      <div className="exp">
        <div className="card rv">
          <div className="pad">
            <div className="sec-h"><h2 className="h2">Print-ready album</h2><span className="chip">{String(album?.album_size || "size from template")}</span></div>
            <div className="specl">
              <div><span>Sheets</span><b className="mono">{String(album?.sheet_count ?? "—")}</b></div>
              <div><span>Size</span><b className="mono">{String(album?.album_size || "—")}</b></div>
              <div><span>Resolution</span><b className="mono">300 dpi</b></div>
              <div><span>Depth</span><b className="mono">16-bit</b></div>
              <div><span>Look</span><b className="mono">{String(album?.style_family || "—")}</b></div>
              <div><span>Status</span><b className="mono">{humanStatus(status)}</b></div>
            </div>
            <div style={{ display: "flex", gap: 10, marginTop: 16, flexWrap: "wrap" }}>
              <button className="btn primary" type="button" onClick={() => void renderPdf()}><span>Render print files</span></button>
              {pdf ? <a className="btn" href={pdf}><span>Download PDF</span></a> : null}
            </div>
          </div>
        </div>
        <div className="card rv">
          <div className="pad">
            <div className="sec-h"><h2 className="h2">Finished film</h2></div>
            <p className="muted">{filmLine}</p>
            <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
              {film ? <a className="btn primary" href={film}><span>Download film</span></a> : <span className="chip">No film render yet</span>}
            </div>
          </div>
        </div>
      </div>
      <div className="card pad sec rv">
        <h2 className="h2" style={{ fontSize: 22 }}>Preflight</h2>
        <div className="check">
          {checks.map((c) => (
            <div key={c.label} className="ck"><i>{c.ok ? "✓" : "!"}</i>{c.label}</div>
          ))}
        </div>
      </div>
    </FlowShell>
  );
}

export default function ExportPage() {
  return <Suspense fallback={<div className="page">Loading…</div>}><ExportInner /></Suspense>;
}

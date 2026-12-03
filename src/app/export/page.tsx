"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { FlowShell } from "@/components/thoranam/FlowShell";
import { AlbumHealth } from "@/components/thoranam/AlbumHealth";
import { albumStatus } from "@/lib/status";
import {
  type AlbumSheet,
  getAlbum,
  listAlbumSheets,
  listFilmJobs,
  listFootage,
  getFilm,
  listRenderJobs,
  listSongs,
  triggerRender,
} from "@/lib/api";

function ExportInner() {
  const albumId = useSearchParams().get("albumId");
  const [pdf, setPdf] = useState<string | null>(null);
  const [film, setFilm] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [checks, setChecks] = useState<Array<{ ok: boolean; label: string }>>([]);
  const [error, setError] = useState("");
  const [filmLine, setFilmLine] = useState("Rendered on the video step from the footage and songs you uploaded.");
  const [album, setAlbum] = useState<Record<string, unknown> | null>(null);
  const [sheetRows, setSheetRows] = useState<AlbumSheet[]>([]);
  const [rendering, setRendering] = useState(false);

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
    setSheetRows(sheets);
    const slots = sheets.flatMap((s) => s.slots);
    const filled = slots.filter((s) => s.image_id || s.preview_url).length;
    setChecks([
      { ok: sheets.length > 0, label: `${sheets.length} sheets from the selected template` },
      { ok: slots.length > 0 && filled === slots.length, label: `${filled} of ${slots.length} photo windows are filled` },
      { ok: true, label: "Print lock is 300 dpi and 16-bit RGB" },
      { ok: clips.length > 0 && films.some((j) => j.status === "COMPLETED"), label: clips.length ? (films.some((j) => j.status === "COMPLETED") ? `Film rendered from ${clips.length} clips` : `${clips.length} footage clips, film not rendered yet`) : "No footage uploaded, so there is no film (optional)" },
      { ok: songs.length > 0 || Boolean(filmEdit?.music_id), label: songs.length ? `${songs.length} songs uploaded` : filmEdit?.music_id ? "In-app music bed is in use" : "No songs chosen for the film (optional)" },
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
        if (!cancel) setError(/failed to fetch|network/i.test(e instanceof Error ? e.message : "") ? "The studio could not reach the server. Check the connection and reload." : "This album could not be opened. Reload to try again.");
      }
    })();
    return () => { cancel = true; };
    // refresh reads albumId from the closure on purpose
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [albumId]);

  async function renderPdf() {
    if (!albumId) return;
    setError("");
    setRendering(true);
    try {
    const job = await triggerRender(Number(albumId)).catch(() => null);
    if (!job) { setError("The print render could not start. Try again in a moment."); return; }
    setStatus("RENDER_RUNNING");
    for (let i = 0; i < 30; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      const jobs = await listRenderJobs(Number(albumId));
      const mine = jobs.find((j) => j.id === job.job_id);
      if (mine?.status === "COMPLETED") {
        setPdf(mine.output_pdf_url || null);
        setStatus("READY");
        await refresh();
        return;
      }
      if (mine?.status === "FAILED") {
        setError("The print render stopped before it finished. Check that every window has a photo, then try again.");
        return;
      }
    }
    setError("The print render is taking longer than usual. It keeps going; come back to this page in a few minutes.");
    } finally {
      setRendering(false);
    }
  }

  const openCount = sheetRows.flatMap((sheet) => sheet.slots).filter((slot) => !slot.preview_url && !slot.image_id).length;
  const reported = albumStatus(status);
  const shownStatus = openCount && ["ok", "bad"].includes(reported.tone) ? { label: "Needs photos" } : status ? reported : { label: "Not rendered" };

  return (
    <FlowShell
      step="export"
      albumId={albumId}
      kicker="Step 11 · Export"
      headline="Deliver the *album* and the film."
      lede="Print files use the photos you placed and the edits you saved. The film link is the render made from uploaded footage."
      meta={shownStatus.label}
    >
      {error ? <div className="note state-error" role="alert" style={{ marginBottom: 12 }}>{error}</div> : null}
      {albumId ? <AlbumHealth albumId={albumId} status={status} sheets={sheetRows} problems={qualityProblems(album)} /> : (
        <div className="state empty-state"><b>No album is open</b><span>Open an album from the studio to see what is ready to deliver.</span></div>
      )}
      <div className="exp" style={{ marginTop: 18 }}>
        <div className="card rv">
          <div className="pad">
            <div className="sec-h"><h2 className="h2">Print-ready album</h2></div>
            <div className="specl">
              <div><span>Sheets</span><b className="mono">{String(album?.sheet_count ?? "—")}</b></div>
              <div><span>Size</span><b className="mono">{String(album?.album_size || "—").replace("x", " × ")} in</b></div>
              <div><span>Resolution</span><b className="mono">300 dpi</b></div>
              <div><span>Depth</span><b className="mono">16-bit</b></div>
              <div><span>Look</span><b className="mono">{lookName(String(album?.style_family || ""))}</b></div>
              <div><span>Status</span><b className="mono">{shownStatus.label}</b></div>
            </div>
            <div style={{ display: "flex", gap: 10, marginTop: 16, flexWrap: "wrap" }}>
              {pdf ? <a className="btn primary" href={pdf}><span>Download print PDF</span></a> : null}
              <button className={`btn ${pdf ? "" : "primary"}`} type="button" disabled={rendering} onClick={() => void renderPdf()}>
                <span>{rendering ? "Rendering print files" : openCount ? "Render a proof with open windows" : pdf ? "Render again" : "Render print files"}</span>
              </button>
            </div>
            {openCount && !pdf ? <p className="muted" style={{ fontSize: 12.5, margin: "10px 0 0" }}>A proof shows the open windows blank. Fill them first for the final print.</p> : null}
          </div>
        </div>
        <div className="card rv">
          <div className="pad">
            <div className="sec-h"><h2 className="h2">Finished film</h2></div>
            <p className="muted">{filmLine}</p>
            <div style={{ display: "flex", gap: 10, marginTop: 16, flexWrap: "wrap" }}>
              {film ? <a className="btn primary" href={film}><span>Download film</span></a> : (
                <>
                  <span className="pill">No film yet</span>
                  {albumId ? <a className="btn" href={`/video?albumId=${albumId}`}>Make the film</a> : null}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
      <div className="card pad sec rv">
        <h2 className="h2" style={{ fontSize: 22 }}>Preflight</h2>
        <div className="pre">
          {checks.map((c) => (
            <div key={c.label} className={`pre-row ${c.ok ? "ok" : /optional/.test(c.label) ? "opt" : "no"}`}>
              <i aria-hidden>{c.ok ? "✓" : /optional/.test(c.label) ? "–" : "!"}</i>
              <span>{c.label}</span>
            </div>
          ))}
        </div>
      </div>
    </FlowShell>
  );
}

export default function ExportPage() {
  return <Suspense fallback={<div className="page" />}><ExportInner /></Suspense>;
}

function lookName(value: string) {
  if (value === "traditional") return "Traditional";
  if (value === "candid") return "Candid";
  if (value === "both" || value === "traditional_candid") return "Trad. + Candid";
  return "—";
}

function qualityProblems(album: Record<string, unknown> | null): string[] {
  const config = (album?.background_config || null) as { quality_gate?: { problems?: unknown } } | null;
  const list = config?.quality_gate?.problems;
  return Array.isArray(list) ? list.filter((item): item is string => typeof item === "string") : [];
}

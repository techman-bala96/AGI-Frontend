"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FlowShell } from "@/components/thoranam/FlowShell";
import {
  getFilm,
  listFilmJobs,
  listFootage,
  listSongs,
  registerFootage,
  registerSong,
  renderFilm,
  saveFilm,
  type FilmTimeline,
  type MediaClip,
} from "@/lib/api";
import { hrefFor } from "@/lib/flow";
import { uploadChunked } from "@/lib/upload";

const EMPTY: FilmTimeline = { clips: [], songs: [], volumes: { song: -6, live: -14, ducking: "auto" }, markers: [] };

function VideoInner() {
  const router = useRouter();
  const albumId = useSearchParams().get("albumId");
  const [clips, setClips] = useState<MediaClip[]>([]);
  const [songs, setSongs] = useState<MediaClip[]>([]);
  const [timeline, setTimeline] = useState<FilmTimeline>(EMPTY);
  const [active, setActive] = useState<MediaClip | null>(null);
  const [error, setError] = useState("");
  const [job, setJob] = useState<string>("");
  const [output, setOutput] = useState<string | null>(null);
  const timelineRef = useRef(timeline);
  timelineRef.current = timeline;

  function commitTimeline(updater: (current: FilmTimeline) => FilmTimeline) {
    setTimeline((current) => {
      const next = updater(current);
      timelineRef.current = next;
      return next;
    });
  }

  async function load() {
    if (!albumId) return;
    const [f, s, film] = await Promise.all([
      listFootage(Number(albumId)),
      listSongs(Number(albumId)),
      getFilm(Number(albumId)),
    ]);
    setClips(f);
    setSongs(s);
    setTimeline({ ...EMPTY, ...film, clips: film.clips || [], songs: film.songs || [], volumes: { ...EMPTY.volumes, ...(film.volumes || {}) } });
    setActive(f[0] || null);
  }
  useEffect(() => {
    let cancel = false;
    load().catch((e) => { if (!cancel) setError(e instanceof Error ? e.message : "Could not load film"); });
    return () => { cancel = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [albumId]);

  async function addFiles(list: FileList | null, kind: "footage" | "song") {
    if (!albumId || !list) return;
    setError("");
    for (const file of Array.from(list)) {
      const up = await uploadChunked(Number(albumId), file, kind);
      if (kind === "footage") await registerFootage(Number(albumId), file.name, up.key, file.type || "video/mp4");
      else await registerSong(Number(albumId), file.name, up.key, file.type || "audio/mpeg");
    }
    const [f, s] = await Promise.all([listFootage(Number(albumId)), listSongs(Number(albumId))]);
    setClips(f);
    setSongs(s);
    setActive((cur) => cur || f[0] || null);
  }

  function addClip(clip: MediaClip) {
    commitTimeline((t) => ({
      ...t,
      clips: [...t.clips, { footage_id: clip.id, in_sec: 0, out_sec: clip.duration_sec ?? null, order: t.clips.length }],
    }));
  }

  async function persist(next = timelineRef.current) {
    if (!albumId) return;
    await saveFilm(Number(albumId), next);
  }

  async function render() {
    if (!albumId) return;
    setError("");
    await persist(timelineRef.current);
    const started = await renderFilm(Number(albumId));
    setJob(`Render ${started.job_id} queued`);
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 1500));
      const jobs = await listFilmJobs(Number(albumId));
      const mine = jobs.find((j) => j.id === started.job_id);
      if (!mine) continue;
      setJob(`${mine.status}${mine.progress != null ? ` · ${Math.round(mine.progress * 100)}%` : ""}`);
      if (mine.status === "COMPLETED") {
        setOutput(mine.output_url || null);
        return;
      }
      if (mine.status === "FAILED") {
        setError(mine.error_message || "Render failed");
        return;
      }
    }
  }

  return (
    <FlowShell
      step="video"
      albumId={albumId}
      kicker="Step 10 · Event video"
      headline="Cut the *real* footage into the film."
      lede="Upload the clips you shot and the songs underneath. Large files go to storage in chunks. The film is rendered from those files, never from still photos."
      onNext={async () => { await persist(); if (albumId) router.push(hrefFor("export", albumId)); }}
      meta={`${clips.length} clips · ${songs.length} songs`}
    >
      {error ? <div className="note" style={{ marginBottom: 12 }}>{error}</div> : null}
      <div className="vgrid">
        <div className="rv">
          <div className="sec-h"><h2 className="h2" style={{ fontSize: 22 }}>Footage</h2><span className="chip">{clips.length} clips</span></div>
          <div className="bin">
            {clips.map((c) => (
              <button key={c.id} type="button" className={`clip ${active?.id === c.id ? "on" : ""}`} onClick={() => { setActive(c); addClip(c); }}>
                <div><b>{c.filename}</b><small>{c.duration_sec ? `${c.duration_sec.toFixed(1)}s` : "duration pending"}</small></div>
              </button>
            ))}
          </div>
          <label className="drop" style={{ marginTop: 10, display: "block" }}>
            <div style={{ fontWeight: 600 }}>Upload real clips</div>
            <div className="muted" style={{ fontSize: 12 }}>MP4 · MOV · chunked</div>
            <input hidden type="file" accept="video/mp4,video/quicktime,video/*" multiple onChange={(e) => void addFiles(e.target.files, "footage")} />
          </label>
        </div>
        <div className="rv">
          <div className="monitor">
            {active?.playback_url ? (
              <video src={active.playback_url} controls style={{ width: "100%", height: "100%", objectFit: "contain", background: "#000" }} />
            ) : <div style={{ color: "var(--muted)", padding: 24 }}>Choose a clip to play the uploaded file.</div>}
          </div>
          <div className="timeline">
            <div className="trk">
              <span>V1</span>
              <div className="lane">
                {timeline.clips.map((c, i) => {
                  const meta = clips.find((x) => x.id === c.footage_id);
                  return (
                    <div key={`${c.footage_id}-${i}`} className="c" style={{ width: 120 }}>
                      <span>{meta?.filename || c.footage_id}</span>
                      <label className="muted" style={{ display: "block", fontSize: 10 }}>
                        in
                        <input type="number" value={c.in_sec} min={0} step={0.1} onChange={(e) => {
                          const in_sec = Number(e.target.value);
                          commitTimeline((t) => ({ ...t, clips: t.clips.map((x, n) => n === i ? { ...x, in_sec } : x) }));
                        }} style={{ width: 48, marginLeft: 4 }} />
                        out
                        <input type="number" value={c.out_sec ?? 0} min={0} step={0.1} onChange={(e) => {
                          const out_sec = Number(e.target.value);
                          commitTimeline((t) => ({ ...t, clips: t.clips.map((x, n) => n === i ? { ...x, out_sec } : x) }));
                        }} style={{ width: 48, marginLeft: 4 }} />
                      </label>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="trk">
              <span>A1</span>
              <div className="lane a">
                {timeline.songs.map((s, i) => (
                  <div key={`${s.song_id}-${i}`} className="w" style={{ width: 160 }}>
                    <span>{songs.find((x) => x.id === s.song_id)?.filename || "song"}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="side rv">
          <div className="card pad">
            <h2 className="h2" style={{ fontSize: 22 }}>Songs</h2>
            {songs.map((s) => (
              <button key={s.id} type="button" className="song" onClick={() => commitTimeline((t) => ({ ...t, songs: [...t.songs, { song_id: s.id, start_sec: 0, volume_db: t.volumes.song ?? -6 }] }))}>
                <div>{s.filename}<small>Click to lay it on the timeline</small></div>
              </button>
            ))}
            <label className="btn" style={{ width: "100%", margin: "6px 0 14px" }}>
              <span>Add a song</span>
              <input hidden type="file" accept="audio/*" onChange={(e) => void addFiles(e.target.files, "song")} />
            </label>
            <div className="sl">
              <span>Song volume</span>
              <input type="range" min={-24} max={6} value={timeline.volumes.song ?? -6} onChange={(e) => commitTimeline((t) => ({ ...t, volumes: { ...t.volumes, song: Number(e.target.value) } }))} />
              <span className="v">{timeline.volumes.song ?? -6} dB</span>
            </div>
            <button className="btn warm" type="button" style={{ width: "100%", marginTop: 12 }} onClick={() => void render()}>Render the film</button>
            {job ? <p className="muted" style={{ marginTop: 8 }}>{job}</p> : null}
            {output ? <a className="btn primary" href={output} style={{ marginTop: 8 }}><span>Download film</span></a> : null}
          </div>
        </div>
      </div>
    </FlowShell>
  );
}

export default function VideoPage() {
  return <Suspense fallback={<div className="page">Loading…</div>}><VideoInner /></Suspense>;
}

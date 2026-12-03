"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FlowShell } from "@/components/thoranam/FlowShell";
import {
  autoEditFilm,
  getAlbum,
  getEventTypes,
  getFilm,
  listFilmJobs,
  listFootage,
  listMusic,
  listSongs,
  registerFootage,
  registerSong,
  renderFilm,
  saveFilm,
  type FilmBrief,
  type FilmTimeline,
  type MediaClip,
} from "@/lib/api";
import { hrefFor } from "@/lib/flow";
import { uploadChunked } from "@/lib/upload";

const EMPTY: FilmTimeline = { clips: [], songs: [], volumes: { song: -10, live: -14, ducking: "auto" }, markers: [], brief: {}, music_id: null };

const PROMPTS: Record<string, string> = {
  wedding: "Bride and groom",
  reception: "Bride and groom",
  engagement: "Bride and groom",
  birthday: "The person whose birthday it is",
  "baby-shower": "The mother",
  valaikappu: "The mother",
  maternity: "The mother",
};

function VideoInner() {
  const router = useRouter();
  const albumId = useSearchParams().get("albumId");
  const [clips, setClips] = useState<MediaClip[]>([]);
  const [songs, setSongs] = useState<MediaClip[]>([]);
  const [library, setLibrary] = useState<Array<{ id: string; title: string; license: string; source: string }>>([]);
  const [timeline, setTimeline] = useState<FilmTimeline>(EMPTY);
  const [active, setActive] = useState<MediaClip | null>(null);
  const [error, setError] = useState("");
  const [job, setJob] = useState("");
  const [output, setOutput] = useState<string | null>(null);
  const [prompt, setPrompt] = useState("Bride and groom");
  const timelineRef = useRef(timeline);
  timelineRef.current = timeline;

  function commitTimeline(updater: (current: FilmTimeline) => FilmTimeline) {
    setTimeline((current) => {
      const next = updater(current);
      timelineRef.current = next;
      return next;
    });
  }

  function setBrief(partial: FilmBrief) {
    const next = { ...timelineRef.current, brief: { ...(timelineRef.current.brief || {}), ...partial } };
    timelineRef.current = next;
    setTimeline(next);
  }

  async function load() {
    if (!albumId) return;
    const album = await getAlbum(Number(albumId)).catch(() => null);
    const events = await getEventTypes().catch(() => []);
    const slug = (events.find((e) => e.id === album?.event_type_id)?.slug || "wedding").replace(/_/g, "-");
    setPrompt(PROMPTS[slug] || "The main persons");
    const [f, s, film, beds] = await Promise.all([
      listFootage(Number(albumId)),
      listSongs(Number(albumId)),
      getFilm(Number(albumId)),
      listMusic(slug),
    ]);
    setClips(f);
    setSongs(s);
    setLibrary(beds);
    const typed = timelineRef.current.brief || {};
    const next = { ...EMPTY, ...film, clips: film.clips || [], songs: film.songs || [], brief: { event_slug: slug, ...(film.brief || {}), ...typed }, volumes: { ...EMPTY.volumes, ...(film.volumes || {}) } };
    if (!next.music_id && beds[0]) next.music_id = beds[0].id;
    setTimeline(next);
    timelineRef.current = next;
    if (next.music_id && next.music_id !== film.music_id) {
      await saveFilm(Number(albumId), next).catch(() => {});
    }
    setActive(f[0] || null);
  }

  useEffect(() => {
    let cancel = false;
    load().catch((e) => { if (!cancel) setError("The film desk could not be opened. Reload to try again."); });
    return () => { cancel = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [albumId]);

  async function addFiles(list: FileList | null, kind: "footage" | "song" | "title") {
    if (!albumId || !list) return;
    setError("");
    for (const file of Array.from(list)) {
      const up = await uploadChunked(Number(albumId), file, kind === "title" ? "photo" : kind);
      if (kind === "footage") await registerFootage(Number(albumId), file.name, up.key, file.type || "video/mp4");
      else if (kind === "song") await registerSong(Number(albumId), file.name, up.key, file.type || "audio/mpeg");
      else setBrief({ photo_key: up.key });
    }
    if (kind !== "title") {
      const [f, s] = await Promise.all([listFootage(Number(albumId)), listSongs(Number(albumId))]);
      setClips(f);
      setSongs(s);
      setActive((cur) => cur || f[0] || null);
    }
    await saveFilm(Number(albumId), timelineRef.current);
  }

  async function auto() {
    if (!albumId) return;
    setError("");
    await saveFilm(Number(albumId), timelineRef.current);
    const next = await autoEditFilm(Number(albumId));
    const merged = { ...timelineRef.current, ...next, brief: { ...(timelineRef.current.brief || {}), ...(next.brief || {}) } };
    setTimeline(merged);
    timelineRef.current = merged;
  }

  async function render() {
    if (!albumId) return;
    setError("");
    await saveFilm(Number(albumId), timelineRef.current);
    const started = await renderFilm(Number(albumId));
    setJob("Render queued");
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
        setError("The film render stopped before it finished. Check the clips and try again.");
        return;
      }
    }
  }

  const brief = timeline.brief || {};

  return (
    <FlowShell
      step="video"
      albumId={albumId}
      kicker="Step 10 · Event video"
      headline="Cut the *real* footage into the film."
      lede="Upload the rushes. The studio drops the dark, blurry and idle parts, opens with a title from the people and the place, and lays a royalty-free bed underneath. A song of your own is optional."
      onNext={async () => { if (albumId) { await saveFilm(Number(albumId), timelineRef.current); router.push(hrefFor("export", albumId)); } }}
      meta={clips.length ? `${clips.length} clips` : "No footage yet"}
    >
      {error ? <div className="state state-error" role="alert" style={{ marginBottom: 12 }}><b>The film desk could not finish that</b><span>{error}</span></div> : null}
      <div className="film-desk">
      <div className="title-stage">
        <div className="title-card" aria-label="Title card preview">
          <p>{brief.event_name || "The wedding of"}</p>
          <h2>{brief.main_persons || prompt}</h2>
          <span>{[brief.venue, brief.date].filter(Boolean).join(" · ") || "Venue · date"}</span>
        </div>
        <h2 className="h2" style={{ fontSize: 26 }}>Opening title</h2>
        <div className="brief" style={{ marginTop: 12 }}>
          <label className="fld">Event name <input aria-label="Event name" value={brief.event_name || ""} onChange={(e) => setBrief({ event_name: e.target.value })} /></label>
          <label className="fld">Main persons <input aria-label="Main persons" placeholder={prompt} value={brief.main_persons || ""} onChange={(e) => setBrief({ main_persons: e.target.value })} /></label>
          <label className="fld">Parents <input aria-label="Parents" placeholder="Optional" value={brief.parents || ""} onChange={(e) => setBrief({ parents: e.target.value })} /></label>
          <label className="fld">Venue <input aria-label="Venue" value={brief.venue || ""} onChange={(e) => setBrief({ venue: e.target.value })} /></label>
          <label className="fld">Date <input aria-label="Date" value={brief.date || ""} onChange={(e) => setBrief({ date: e.target.value })} /></label>
          <label className="btn"><span>{brief.photo_key ? "Photo of the main persons added" : "Photo of the main persons"}</span>
            <input hidden type="file" accept="image/*" aria-label="Photo of the main persons" onChange={(e) => void addFiles(e.target.files, "title")} />
          </label>
        </div>
      </div>
      <div className="vgrid">
        <div>
          <div className="sec-h"><h2 className="h2" style={{ fontSize: 22 }}>Footage</h2><span className="chip">{clips.length} clips</span></div>
          <div className="bin">
            {clips.length === 0 ? <div className="state empty-state"><b>No rushes yet</b><span>Upload the camera originals. The timeline fills as they land.</span></div> : null}
            {clips.map((c) => (
              <button key={c.id} type="button" className={`clip ${active?.id === c.id ? "on" : ""}`} onClick={() => setActive(c)}>
                <div><b>{c.filename}</b><small>{c.duration_sec ? `${c.duration_sec.toFixed(1)}s` : "duration pending"}</small></div>
              </button>
            ))}
          </div>
          <label className="drop" style={{ marginTop: 10, display: "block" }}>
            <div style={{ fontWeight: 600 }}>Upload real clips</div>
            <div className="muted" style={{ fontSize: 12 }}>MP4 · MOV · chunked</div>
            <input hidden type="file" accept="video/mp4,video/quicktime,video/*" multiple onChange={(e) => void addFiles(e.target.files, "footage")} />
          </label>
          <div className="monitor" style={{ marginTop: 12 }}>
            {active?.playback_url ? <video src={active.playback_url} controls style={{ width: "100%", height: "100%", objectFit: "contain", background: "#000" }} /> : <div className="monitor-empty"><b>{active?.filename || "No clip selected"}</b><span>The picture sits here when a rush is chosen.</span></div>}
          </div>
          {timeline.clips.length ? <div className="timeline">
            <div className="trk"><span>V1</span>
              <div className="lane">
                {timeline.clips.map((c, i) => (
                  <div key={`${c.footage_id}-${i}`} className="c" style={{ width: 140 }}>
                    <span>{clips.find((x) => x.id === c.footage_id)?.filename || c.footage_id}</span>
                    <label className="muted" style={{ display: "block", fontSize: 10 }}>
                      in
                      <input aria-label={`In ${i}`} type="number" value={c.in_sec} min={0} step={0.1} onChange={(e) => {
                        const in_sec = Number(e.target.value);
                        commitTimeline((t) => ({ ...t, clips: t.clips.map((x, n) => n === i ? { ...x, in_sec } : x) }));
                      }} style={{ width: 52, marginLeft: 4 }} />
                      out
                      <input aria-label={`Out ${i}`} type="number" value={c.out_sec ?? 0} min={0} step={0.1} onChange={(e) => {
                        const out_sec = Number(e.target.value);
                        commitTimeline((t) => ({ ...t, clips: t.clips.map((x, n) => n === i ? { ...x, out_sec } : x) }));
                      }} style={{ width: 52, marginLeft: 4 }} />
                    </label>
                  </div>
                ))}
              </div>
            </div>
          </div> : null}
          {(timeline.auto_notes || []).length ? <p className="muted" style={{ marginTop: 8 }}>{timeline.auto_notes?.join(" · ")}</p> : null}
        </div>
        <div className="side">
          <div className="card pad">
            <h2 className="h2" style={{ fontSize: 22 }}>Music</h2>
            {library.length === 0 ? <div className="state empty-state"><b>No music bed</b><span>The in-app beds appear when the studio can reach them.</span></div> : null}
            {library.map((bed) => (
              <button key={bed.id} type="button" className={`song ${timeline.music_id === bed.id ? "on" : ""}`} onClick={() => commitTimeline((t) => ({ ...t, music_id: bed.id }))}>
                <div>{bed.title}<small>{timeline.music_id === bed.id ? "Selected · royalty-free original" : bed.license}</small></div>
                <svg className="wave" viewBox="0 0 120 28" aria-hidden="true">
                  {Array.from({ length: 28 }, (_, index) => {
                    const height = 6 + ((index * 17 + bed.title.length) % 18);
                    return <rect key={index} x={index * 4.2} y={14 - height / 2} width="2.2" height={height} />;
                  })}
                </svg>
              </button>
            ))}
            <p className="muted" style={{ fontSize: 12 }}>{library.find((b) => b.id === timeline.music_id)?.source}</p>
            {songs.map((s) => (
              <button key={s.id} type="button" className="song" onClick={() => commitTimeline((t) => ({ ...t, songs: [...t.songs, { song_id: s.id, start_sec: 0, volume_db: -8 }] }))}>
                <div>{s.filename}<small>Your upload · click to lay it on the timeline</small></div>
              </button>
            ))}
            <label className="btn" style={{ width: "100%", margin: "6px 0 14px" }}>
              <span>Add your own song, optional</span>
              <input hidden type="file" accept="audio/*" onChange={(e) => void addFiles(e.target.files, "song")} />
            </label>
            <button className="btn" type="button" style={{ width: "100%" }} onClick={() => void auto()}>Auto-edit the rushes</button>
            <button className="btn warm" type="button" style={{ width: "100%", marginTop: 8 }} onClick={() => void render()}>Render the film</button>
            {job ? <p className="muted" style={{ marginTop: 8 }}>{job}</p> : null}
            {output ? <a className="btn primary" href={output} style={{ marginTop: 8 }}><span>Download film</span></a> : null}
            {output ? <video src={output} controls style={{ width: "100%", marginTop: 10, borderRadius: 8 }} /> : null}
          </div>
        </div>
      </div>
      </div>
    </FlowShell>
  );
}

export default function VideoPage() {
  return <Suspense fallback={<div className="page" />}><VideoInner /></Suspense>;
}

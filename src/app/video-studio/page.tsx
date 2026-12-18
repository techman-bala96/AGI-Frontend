"use client";

import "@/styles/video-studio.css";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Lockup } from "@/components/thoranam/Mark";
import { AccountMenu } from "@/components/thoranam/AccountMenu";
import {
  cleanRawCache,
  cleanupVideoStorage,
  createVideoProject,
  getVideoStorage,
  type VideoStudioStorage,
  generateFilm,
  getVideoProject,
  getVideoStudioMeta,
  importDriveLink,
  listVideoProjects,
  removeClip,
  updateTimeline,
  uploadCustomMusic,
  uploadRawFootage,
  vsMediaUrl,
  type TimelineShot,
  type DirectorSettings,
  type VideoProject,
  type VideoStudioMeta,
} from "@/lib/videoStudioApi";

function formatBytes(bytes: number): string {
  if (!bytes) return "0 MB";
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatSec(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m > 0 ? `${m}m ${r.toString().padStart(2, "0")}s` : `${r}s`;
}

export default function VideoStudioPage() {
  const [meta, setMeta] = useState<VideoStudioMeta | null>(null);
  const [project, setProject] = useState<VideoProject | null>(null);
  const [recentProjects, setRecentProjects] = useState<VideoProject[]>([]);

  // Form state
  const [eventType, setEventType] = useState("wedding");
  const [title, setTitle] = useState("Priya & Arun");
  const [eventDate, setEventDate] = useState("18 December 2026");
  const [venue, setVenue] = useState("Thanjavur Palace Hall");
  const [themeId, setThemeId] = useState("royal_classic");
  const [filmMode, setFilmMode] = useState("highlight");
  const [aspectRatio, setAspectRatio] = useState("16:9");
  const [musicId, setMusicId] = useState("royal-strings");

  // Input tabs & status
  const [inputTab, setInputTab] = useState<"upload" | "drive">("upload");
  const [driveUrl, setDriveUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [busyMsg, setBusyMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  // Audio preview state
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const musicInputRef = useRef<HTMLInputElement | null>(null);

  // Editable timeline mirror
  const [shots, setShots] = useState<TimelineShot[]>([]);
  const [timelineDirty, setTimelineDirty] = useState(false);
  const [directorOpen, setDirectorOpen] = useState(false);
  const [studioStorage, setStudioStorage] = useState<VideoStudioStorage | null>(null);
  const [cleaningStorage, setCleaningStorage] = useState(false);
  const [director, setDirector] = useState<DirectorSettings>({
    letterbox: false,
    grade_intensity: "cinematic",
    music_volume: null,
    original_audio_volume: null,
    export_quality: "720p",
  });

  useEffect(() => {
    getVideoStudioMeta()
      .then((m) => setMeta(m))
      .catch((e) => setErrorMsg(e instanceof Error ? e.message : "Could not load Video Studio metadata"));
    listVideoProjects()
      .then((rows) => setRecentProjects(rows.slice(0, 6)))
      .catch(() => setRecentProjects([]));
    getVideoStorage()
      .then((st) => setStudioStorage(st))
      .catch(() => setStudioStorage(null));
  }, []);

  // Poll project while importing / analyzing / rendering
  useEffect(() => {
    if (!project) return;
    if (!["importing", "queued", "analyzing", "rendering"].includes(project.status)) return;
    const timer = window.setInterval(async () => {
      try {
        const fresh = await getVideoProject(project.id);
        setProject(fresh);
        if (fresh.timeline?.shots?.length && !timelineDirty) {
          setShots(fresh.timeline.shots);
          if (fresh.director) setDirector(fresh.director);
        }
        if (fresh.status === "ready") {
          setOkMsg("Your Album Intelligence film is ready to preview and download.");
          setErrorMsg(null);
          listVideoProjects().then((rows) => setRecentProjects(rows.slice(0, 6))).catch(() => {});
          getVideoStorage().then((st) => setStudioStorage(st)).catch(() => {});
        } else if (fresh.status === "error") {
          setErrorMsg(fresh.error || "Video processing failed. Please check your footage and try again.");
        }
      } catch {
        /* keep polling */
      }
    }, 900);
    return () => window.clearInterval(timer);
  }, [project, timelineDirty]);

  function loadExistingProject(p: VideoProject) {
    setProject(p);
    setEventType(p.event_type);
    setTitle(p.title);
    setEventDate(p.event_date);
    setVenue(p.venue);
    setThemeId(p.theme_id);
    setFilmMode(p.film_mode);
    setAspectRatio(p.aspect_ratio);
    setMusicId(p.music_id);
    setShots(p.timeline?.shots || []);
    if (p.director) setDirector(p.director);
    setTimelineDirty(false);
    setErrorMsg(p.error || null);
    setOkMsg(null);
  }

  function handleSelectEvent(evId: string) {
    setEventType(evId);
    const prof = meta?.event_types.find((e) => e.id === evId);
    if (prof) {
      setThemeId(prof.default_theme);
      setMusicId(prof.default_music);
    }
  }

  async function ensureProject(): Promise<VideoProject> {
    if (project) {
      // Sync latest setup fields before action
      const updated = await updateTimeline(project.id, {
        title: title.trim() || "Untitled Film",
        event_type: eventType,
        event_date: eventDate.trim(),
        venue: venue.trim(),
        theme_id: themeId,
        film_mode: filmMode,
        aspect_ratio: aspectRatio,
        music_id: musicId,
        rerender: false,
      });
      setProject(updated);
      return updated;
    }
    const created = await createVideoProject({
      title: title.trim() || "Untitled Film",
      event_type: eventType,
      event_date: eventDate.trim(),
      venue: venue.trim(),
      theme_id: themeId,
      film_mode: filmMode,
      aspect_ratio: aspectRatio,
      music_id: musicId,
    });
    setProject(created);
    return created;
  }

  async function handleFilesChosen(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg(null);
    setOkMsg(null);
    setUploading(true);
    setBusyMsg(`Uploading ${fileList.length} raw video clip(s)…`);
    try {
      const proj = await ensureProject();
      const res = await uploadRawFootage(proj.id, Array.from(fileList));
      setProject(res.project);
      if (res.rejected.length > 0) {
        setErrorMsg(res.rejected.map((r) => `${r.name}: ${r.reason}`).join(" · "));
      }
      if (res.added_count > 0) {
        setOkMsg(`Added ${res.added_count} raw video clip(s) ready for smart editing.`);
      }
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
      setBusyMsg(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleDriveImport() {
    if (!driveUrl.trim()) {
      setErrorMsg("Paste a Google Drive file or folder link first.");
      return;
    }
    setErrorMsg(null);
    setOkMsg(null);
    try {
      const proj = await ensureProject();
      const updated = await importDriveLink(proj.id, driveUrl.trim());
      setProject(updated);
      setDriveUrl("");
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Google Drive import failed");
    }
  }

  async function handleCustomMusic(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg(null);
    try {
      const proj = await ensureProject();
      const updated = await uploadCustomMusic(proj.id, fileList[0]);
      setProject(updated);
      setMusicId("custom");
      setOkMsg(`Custom soundtrack "${fileList[0].name}" attached.`);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Could not attach music file");
    } finally {
      if (musicInputRef.current) musicInputRef.current.value = "";
    }
  }

  async function handleRemoveClip(clipId: string) {
    if (!project) return;
    try {
      const updated = await removeClip(project.id, clipId);
      setProject(updated);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Could not remove clip");
    }
  }

  async function handleGenerate() {
    setErrorMsg(null);
    setOkMsg(null);
    try {
      const proj = await ensureProject();
      if (!proj.clips.length) {
        setErrorMsg("Upload raw video clips or import a Google Drive folder before generating.");
        return;
      }
      setTimelineDirty(false);
      const started = await generateFilm(proj.id);
      setProject(started);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Could not start film generation");
    }
  }

  function toggleShotSlowMo(shotId: string) {
    setShots((prev) => prev.map((s) => (s.shot_id === shotId ? { ...s, slow_mo: !s.slow_mo } : s)));
    setTimelineDirty(true);
  }

  function toggleShotIncluded(shotId: string) {
    setShots((prev) => prev.map((s) => (s.shot_id === shotId ? { ...s, included: !s.included } : s)));
    setTimelineDirty(true);
  }

  function moveShot(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= shots.length) return;
    const copy = [...shots];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    setShots(copy);
    setTimelineDirty(true);
  }

  async function handleApplyEditsAndRerender() {
    if (!project) return;
    setErrorMsg(null);
    setOkMsg(null);
    try {
      const updated = await updateTimeline(project.id, {
        title: title.trim() || "Untitled Film",
        event_type: eventType,
        event_date: eventDate.trim(),
        venue: venue.trim(),
        theme_id: themeId,
        film_mode: filmMode,
        aspect_ratio: aspectRatio,
        music_id: musicId,
        shot_order: shots.map((s) => s.shot_id),
        director,
        shots: shots.map((s) => ({
          shot_id: s.shot_id,
          slow_mo: s.slow_mo,
          chapter_label: s.chapter_label,
          start_s: s.start_s,
          end_s: s.end_s,
          speed: s.speed ?? (s.slow_mo ? 0.68 : 1),
          transition: s.transition || "auto",
          included: s.included,
        })),
        rerender: true,
      });
      setTimelineDirty(false);
      setProject(updated);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Could not re-render film");
    }
  }

  async function handleStudioStorageCleanup() {
    setCleaningStorage(true);
    try {
      const res = await cleanupVideoStorage({ max_age_hours: 24, include_raw_cache: false });
      setStudioStorage(res.storage);
      setOkMsg(
        res.freed_bytes > 0
          ? `Reclaimed ${formatBytes(res.freed_bytes)} of temporary studio cache. Rendered films remain intact.`
          : "Studio temporary storage is already clean."
      );
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Could not clean temporary storage");
    } finally {
      setCleaningStorage(false);
    }
  }

  async function handleCleanRawCache() {
    if (!project) return;
    try {
      const res = await cleanRawCache(project.id);
      setProject((p) => (p ? { ...p, raw_cleaned: true } : p));
      setOkMsg(`Cleaned temporary raw cache (${formatBytes(res.freed_bytes)} freed). Final HD MP4 remains ready.`);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Could not clean cache");
    }
  }

  function toggleAudioPreview(trackId: string, streamUrl: string) {
    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.onended = () => setPlayingTrackId(null);
    }
    const el = audioRef.current;
    if (playingTrackId === trackId) {
      el.pause();
      setPlayingTrackId(null);
      return;
    }
    el.src = vsMediaUrl(streamUrl);
    el.play().catch(() => {});
    setPlayingTrackId(trackId);
  }

  const isBusy = Boolean(project && ["importing", "queued", "analyzing", "rendering"].includes(project.status));

  return (
    <div className="vs-shell">
      <header className="vs-topbar">
        <Lockup />
        <nav className="vs-mode-switch" aria-label="Studio workspace">
          <Link href="/dashboard">Photo Albums</Link>
          <Link href="/video-studio" className="active">Video Studio</Link>
        </nav>
        <span style={{ flex: 1 }} />
        <AccountMenu />
      </header>

      <main className="vs-main">
        <section className="vs-hero">
          <div>
            <div className="vs-hero-kicker">Album Intelligence · Video Studio</div>
            <h1>Turn raw event footage into a cinema-grade film</h1>
            <p>
              Upload raw clips or paste a Google Drive link. Album Intelligence drops shaky frames, highlights key faces,
              adds animated editorial title cards, smooth slow-motion, colour grading, and beat-synced music.
            </p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            {studioStorage ? (
              <div
                className="vs-badge"
                data-testid="vs-storage-pill"
                style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "6px 10px" }}
                title="Active render queue slots and studio disk usage"
              >
                <span>
                  Queue {studioStorage.queue.active_renders}/{studioStorage.queue.max_concurrent_renders}
                  {studioStorage.queue.queued_renders > 0 ? ` (+${studioStorage.queue.queued_renders} waiting)` : ""}
                  {" · "}
                  Storage {formatBytes(studioStorage.total_bytes)}
                </span>
                {studioStorage.reclaimable_bytes > 0 ? (
                  <button
                    type="button"
                    className="vs-btn sm"
                    disabled={cleaningStorage}
                    onClick={() => void handleStudioStorageCleanup()}
                    style={{ padding: "2px 8px", minHeight: 24, fontSize: 11 }}
                  >
                    {cleaningStorage ? "Cleaning…" : "Clean temp"}
                  </button>
                ) : null}
              </div>
            ) : null}
            {recentProjects.length > 0 ? (
              <button
                type="button"
                className="vs-btn sm"
                onClick={() => {
                  setProject(null);
                  setShots([]);
                  setTimelineDirty(false);
                  setOkMsg(null);
                  setErrorMsg(null);
                }}
              >
                + New Film
              </button>
            ) : null}
          </div>
        </section>

        {errorMsg ? <div className="vs-alert error" role="alert">{errorMsg}</div> : null}
        {okMsg ? <div className="vs-alert ok">{okMsg}</div> : null}

        <div className="vs-grid">
          {/* LEFT COLUMN: Setup, Footage, Style & Music */}
          <div className="vs-stack">
            {/* Step 1: Event & Film Setup */}
            <section className="vs-card">
              <div className="vs-card-head">
                <div className="vs-card-title">
                  <span className="vs-step-pill">1</span>
                  <h2>Event &amp; Film Setup</h2>
                </div>
              </div>
              <p className="vs-sub">Choose your occasion — chapters, typography, colour grade, and music adapt automatically.</p>

              <div className="vs-pills" role="group" aria-label="Event type">
                {(meta?.event_types || []).map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    className={`vs-pill ${eventType === ev.id ? "active" : ""}`}
                    onClick={() => handleSelectEvent(ev.id)}
                  >
                    {ev.label}
                  </button>
                ))}
              </div>

              <div className="vs-fields">
                <div className="vs-field full">
                  <label htmlFor="vs-title">Film Title (Couple / Host / Event Name)</label>
                  <input
                    id="vs-title"
                    className="vs-input"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Priya & Arun"
                  />
                </div>
                <div className="vs-field">
                  <label htmlFor="vs-date">Event Date</label>
                  <input
                    id="vs-date"
                    className="vs-input"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    placeholder="18 December 2026"
                  />
                </div>
                <div className="vs-field">
                  <label htmlFor="vs-venue">Venue / City</label>
                  <input
                    id="vs-venue"
                    className="vs-input"
                    value={venue}
                    onChange={(e) => setVenue(e.target.value)}
                    placeholder="Thanjavur Palace Hall"
                  />
                </div>
              </div>

              <div className="vs-field" style={{ marginBottom: 14 }}>
                <label>Film Length &amp; Mode</label>
              </div>
              <div className="vs-choice-grid">
                {(meta?.film_modes || []).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`vs-choice ${filmMode === m.id ? "active" : ""}`}
                    onClick={() => setFilmMode(m.id)}
                  >
                    <strong>{m.label}</strong>
                    <span>{m.duration_label}</span>
                  </button>
                ))}
              </div>

              <div className="vs-field" style={{ marginBottom: 10 }}>
                <label>Aspect Ratio</label>
              </div>
              <div className="vs-choice-grid" style={{ marginBottom: 0 }}>
                {(meta?.aspect_ratios || []).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    className={`vs-choice ${aspectRatio === r.id ? "active" : ""}`}
                    onClick={() => setAspectRatio(r.id)}
                  >
                    <strong>{r.label}</strong>
                    <span>{r.subtitle}</span>
                  </button>
                ))}
              </div>
            </section>

            {/* Step 2: Raw Footage Input */}
            <section className="vs-card">
              <div className="vs-card-head">
                <div className="vs-card-title">
                  <span className="vs-step-pill">2</span>
                  <h2>Raw Video Footage</h2>
                </div>
                <span className="vs-badge">{project?.clips.length || 0} clips</span>
              </div>
              <p className="vs-sub">
                Genuine moving video files only (MP4, MOV, MKV, WebM). Large Drive folders stream clip-by-clip to stay fast and low-memory.
              </p>

              <div className="vs-tabs">
                <button
                  type="button"
                  className={`vs-tab ${inputTab === "upload" ? "active" : ""}`}
                  onClick={() => setInputTab("upload")}
                >
                  Upload Raw Clips
                </button>
                <button
                  type="button"
                  className={`vs-tab ${inputTab === "drive" ? "active" : ""}`}
                  onClick={() => setInputTab("drive")}
                >
                  Google Drive Link
                </button>
              </div>

              {inputTab === "upload" ? (
                <div
                  className="vs-dropzone"
                  role="button"
                  tabIndex={0}
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") fileInputRef.current?.click();
                  }}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="video/mp4,video/quicktime,video/x-matroska,video/webm,.mp4,.mov,.mkv,.webm,.m4v"
                    multiple
                    style={{ display: "none" }}
                    onChange={(e) => void handleFilesChosen(e.target.files)}
                  />
                  <strong>{uploading ? busyMsg || "Uploading…" : "Drop raw camera clips here or browse files"}</strong>
                  <span style={{ fontSize: 13, color: "var(--muted)" }}>
                    Supports multi-clip upload · Automatic shaky/blurry shot filtering
                  </span>
                </div>
              ) : (
                <div>
                  <div className="vs-drive-row">
                    <input
                      className="vs-input"
                      value={driveUrl}
                      onChange={(e) => setDriveUrl(e.target.value)}
                      placeholder="https://drive.google.com/drive/folders/... or file link"
                      aria-label="Google Drive link"
                    />
                    <button
                      type="button"
                      className="vs-btn primary"
                      disabled={isBusy}
                      onClick={() => void handleDriveImport()}
                    >
                      Import Drive
                    </button>
                  </div>
                  <p style={{ margin: "8px 0 0", fontSize: 12.5, color: "var(--muted)" }}>
                    Tip: Set Google Drive link sharing to &ldquo;Anyone with the link can view&rdquo;.
                  </p>
                </div>
              )}

              {project && project.clips.length > 0 ? (
                <div className="vs-clip-list">
                  {project.clips.map((c) => (
                    <div key={c.id} className="vs-clip-row">
                      <img className="vs-clip-thumb" src={vsMediaUrl(c.thumb_url)} alt={c.name} />
                      <div className="vs-clip-meta">
                        <b>{c.name}</b>
                        <small>
                          {formatSec(c.duration_s)} · {c.width}×{c.height} · {Math.round(c.fps)} fps · {formatBytes(c.size_bytes)}
                        </small>
                      </div>
                      <button
                        type="button"
                        className="vs-btn sm"
                        disabled={isBusy}
                        onClick={() => void handleRemoveClip(c.id)}
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
            </section>

            {/* Step 3: Style & Soundtrack */}
            <section className="vs-card">
              <div className="vs-card-head">
                <div className="vs-card-title">
                  <span className="vs-step-pill">3</span>
                  <h2>Visual Style &amp; Soundtrack</h2>
                </div>
              </div>

              <div className="vs-theme-grid">
                {(meta?.themes || []).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`vs-theme-card ${themeId === t.id ? "active" : ""}`}
                    onClick={() => setThemeId(t.id)}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
                      <strong style={{ fontSize: 14 }}>{t.label}</strong>
                      <span className="vs-swatches">
                        {t.swatch.map((hex) => (
                          <i key={hex} style={{ background: hex }} />
                        ))}
                      </span>
                    </div>
                    <span style={{ fontSize: 12, color: "var(--muted)" }}>{t.tagline}</span>
                  </button>
                ))}
              </div>

              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10, gap: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 600, letterSpacing: "0.04em", textTransform: "uppercase", color: "var(--muted)" }}>
                  Beat-Synced Background Music
                </span>
                <button type="button" className="vs-btn sm" onClick={() => musicInputRef.current?.click()}>
                  + Custom BGM
                </button>
                <input
                  ref={musicInputRef}
                  type="file"
                  accept="audio/*,.mp3,.wav,.m4a,.aac"
                  style={{ display: "none" }}
                  onChange={(e) => void handleCustomMusic(e.target.files)}
                />
              </div>

              <div className="vs-music-list">
                {(meta?.music_tracks || []).map((tr) => (
                  <div key={tr.id} className={`vs-music-row ${musicId === tr.id ? "active" : ""}`}>
                    <button
                      type="button"
                      className="vs-btn sm"
                      onClick={() => toggleAudioPreview(tr.id, tr.stream_url)}
                      aria-label={`Preview ${tr.title}`}
                    >
                      {playingTrackId === tr.id ? "Pause" : "Play"}
                    </button>
                    <div
                      style={{ flex: 1, minWidth: 0, cursor: "pointer" }}
                      onClick={() => setMusicId(tr.id)}
                    >
                      <b style={{ display: "block", fontSize: 13.5 }}>{tr.title}</b>
                      <small style={{ color: "var(--muted)", fontSize: 12 }}>
                        {tr.mood} · {tr.bpm} BPM
                      </small>
                    </div>
                    <button
                      type="button"
                      className={`vs-btn sm ${musicId === tr.id ? "primary" : ""}`}
                      onClick={() => setMusicId(tr.id)}
                    >
                      {musicId === tr.id ? "Selected" : "Use"}
                    </button>
                  </div>
                ))}
                {project?.custom_music_name ? (
                  <div className={`vs-music-row ${musicId === "custom" ? "active" : ""}`}>
                    <div style={{ flex: 1 }}>
                      <b style={{ display: "block", fontSize: 13.5 }}>{project.custom_music_name}</b>
                      <small style={{ color: "var(--muted)", fontSize: 12 }}>Custom uploaded soundtrack</small>
                    </div>
                    <button
                      type="button"
                      className={`vs-btn sm ${musicId === "custom" ? "primary" : ""}`}
                      onClick={() => setMusicId("custom")}
                    >
                      {musicId === "custom" ? "Selected" : "Use"}
                    </button>
                  </div>
                ) : null}
              </div>
            </section>
          </div>

          {/* RIGHT COLUMN: Generate, Live Preview Player, Shot Timeline & Export */}
          <div className="vs-stack">
            <section className="vs-card">
              <div className="vs-card-head">
                <div className="vs-card-title">
                  <span className="vs-step-pill">4</span>
                  <h2>Preview &amp; Export</h2>
                </div>
                {project?.output ? (
                  <span className="vs-badge">
                    {project.output.width}×{project.output.height} · {formatSec(project.output.duration_s)}
                  </span>
                ) : null}
              </div>

              <div className="vs-player-box">
                {project?.output ? (
                  <video
                    key={project.output.preview_url}
                    src={vsMediaUrl(project.output.preview_url)}
                    controls
                    playsInline
                  />
                ) : (
                  <div className="vs-player-empty">
                    <strong>Ready to craft your film</strong>
                    <span>
                      Upload raw footage or import a Google Drive folder, then click Generate Film to preview your
                      edited HD video here.
                    </span>
                  </div>
                )}
              </div>

              {project && (isBusy || project.status === "ready") ? (
                <div className="vs-progress-wrap">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 600 }}>
                    <span>
                      {project.status === "queued" && (project.queue_position || 0) > 0
                        ? `Queue #${project.queue_position} · ${project.stage}`
                        : project.stage}
                    </span>
                    <span>{project.progress}%</span>
                  </div>
                  <div className="vs-progress-bar">
                    <span style={{ width: `${project.progress}%` }} />
                  </div>
                  {project.metrics?.total_s ? (
                    <div style={{ fontSize: 12, color: "var(--muted)" }}>
                      Analyzed in {project.metrics.analysis_s}s · Rendered in {project.metrics.render_s}s · Total{" "}
                      {project.metrics.total_s}s
                    </div>
                  ) : null}
                </div>
              ) : null}

              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 16 }}>
                <button
                  type="button"
                  className="vs-btn primary"
                  disabled={isBusy || uploading || !project?.clips.length}
                  onClick={() => void handleGenerate()}
                  style={{ flex: 1 }}
                >
                  {isBusy ? "Crafting Film…" : project?.output ? "Re-Generate Smart Edit" : "Generate Film"}
                </button>

                {project?.output ? (
                  <a
                    className="vs-btn gold"
                    href={vsMediaUrl(project.output.download_url)}
                    download
                  >
                    Download HD MP4
                  </a>
                ) : null}
              </div>

              {project?.output && !project.raw_cleaned ? (
                <div style={{ marginTop: 12, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 12.5, color: "var(--muted)" }}>
                    Keep server storage lean once you have downloaded your film.
                  </span>
                  <button type="button" className="vs-btn sm" onClick={() => void handleCleanRawCache()}>
                    Clean Raw Cache
                  </button>
                </div>
              ) : null}
            </section>


            <section className="vs-card vs-director">
              <button
                type="button"
                className="vs-director-toggle"
                aria-expanded={directorOpen}
                onClick={() => setDirectorOpen((v) => !v)}
              >
                <span>
                  <b>Director Controls</b>
                  <small>Letterbox, colour grade, audio mix &amp; export quality</small>
                </span>
                <span aria-hidden="true">{directorOpen ? "−" : "+"}</span>
              </button>
              {directorOpen ? (
                <div className="vs-director-body">
                  <label className="vs-switch-row">
                    <input
                      type="checkbox"
                      checked={director.letterbox}
                      onChange={(e) => {
                        setDirector((d) => ({ ...d, letterbox: e.target.checked }));
                        setTimelineDirty(true);
                      }}
                    />
                    <span>2.35:1 Cinema Letterbox Bars</span>
                  </label>

                  <div className="vs-field">
                    <label>Colour Grade Intensity</label>
                    <div className="vs-pills" style={{ marginBottom: 0 }}>
                      {([
                        ["natural", "Natural"],
                        ["cinematic", "Cinematic"],
                        ["rich_film", "Rich Film"],
                      ] as const).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          className={"vs-pill " + (director.grade_intensity === id ? "active" : "")}
                          onClick={() => {
                            setDirector((d) => ({ ...d, grade_intensity: id }));
                            setTimelineDirty(true);
                          }}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="vs-slider">
                    <span>Music Volume <b>{director.music_volume ?? "Auto"}{director.music_volume != null ? "%" : ""}</b></span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={director.music_volume ?? 80}
                      onChange={(e) => {
                        setDirector((d) => ({ ...d, music_volume: Number(e.target.value) }));
                        setTimelineDirty(true);
                      }}
                    />
                  </label>
                  <label className="vs-slider">
                    <span>Original Ceremony Audio <b>{director.original_audio_volume ?? "Auto"}{director.original_audio_volume != null ? "%" : ""}</b></span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={director.original_audio_volume ?? 20}
                      onChange={(e) => {
                        setDirector((d) => ({ ...d, original_audio_volume: Number(e.target.value) }));
                        setTimelineDirty(true);
                      }}
                    />
                  </label>

                  <div className="vs-field">
                    <label>Export Quality</label>
                    <div className="vs-choice-grid" style={{ gridTemplateColumns: "1fr 1fr", marginBottom: 0 }}>
                      {([
                        ["720p", "Fast Preview"],
                        ["1080p", "Full HD Studio Master"],
                      ] as const).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          className={"vs-choice " + (director.export_quality === id ? "active" : "")}
                          onClick={() => {
                            setDirector((d) => ({ ...d, export_quality: id }));
                            setTimelineDirty(true);
                          }}
                        >
                          <strong>{id}</strong>
                          <span>{label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {project && shots.length > 0 ? (
                    <button
                      type="button"
                      className="vs-btn primary"
                      disabled={isBusy}
                      onClick={() => void handleApplyEditsAndRerender()}
                    >
                      Apply Director Settings &amp; Re-Render
                    </button>
                  ) : (
                    <p className="vs-sub" style={{ margin: 0 }}>Generate a film first, then fine-tune the director settings.</p>
                  )}
                </div>
              ) : null}
            </section>

            {/* Step 5: Interactive Shot Timeline */}
            {shots.length > 0 ? (
              <section className="vs-card">
                <div className="vs-card-head">
                  <div className="vs-card-title">
                    <span className="vs-step-pill">5</span>
                    <h2>Quick Timeline Tweaks</h2>
                  </div>
                  <span className="vs-badge">{shots.filter((s) => s.included).length} active shots</span>
                </div>
                <p className="vs-sub">
                  Toggle smooth slow-motion, reorder moments, or skip a shot, then apply your changes.
                </p>

                <div className="vs-shot-list">
                  {shots.map((shot, idx) => (
                    <div key={shot.shot_id} className={`vs-shot-card ${shot.included ? "" : "excluded"}`}>
                      <img className="vs-clip-thumb" src={vsMediaUrl(shot.thumb_url)} alt={shot.chapter_label} />
                      <div className="vs-clip-meta">
                        <label className="vs-chapter-edit">
                          <span>{shot.chapter_number} ·</span>
                          <input
                            className="vs-input vs-chapter-input"
                            value={shot.chapter_label}
                            aria-label={"Chapter title for shot " + (idx + 1)}
                            onChange={(e) => {
                              const v = e.target.value;
                              setShots((prev) => prev.map((x) => (x.shot_id === shot.shot_id ? { ...x, chapter_label: v } : x)));
                              setTimelineDirty(true);
                            }}
                          />
                        </label>
                        <small>
                          {shot.clip_name} · {shot.duration_s}s
                          {shot.face_count > 0 ? ` · ${Math.round(shot.face_count)} face(s)` : ""}
                        </small>
                      </div>
                      <div className="vs-shot-actions">
                        <button
                          type="button"
                          className={`vs-btn sm ${shot.slow_mo ? "primary" : ""}`}
                          onClick={() => toggleShotSlowMo(shot.shot_id)}
                        >
                          {shot.slow_mo ? "Slow-Mo On" : "Slow-Mo"}
                        </button>
                        <button
                          type="button"
                          className="vs-btn sm"
                          disabled={idx === 0}
                          onClick={() => moveShot(idx, -1)}
                          aria-label="Move shot earlier"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          className="vs-btn sm"
                          disabled={idx === shots.length - 1}
                          onClick={() => moveShot(idx, 1)}
                          aria-label="Move shot later"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          className="vs-btn sm"
                          onClick={() => toggleShotIncluded(shot.shot_id)}
                        >
                          {shot.included ? "Skip" : "Restore"}
                        </button>
                      </div>
                      <div className="vs-pro-row">
                        <label>
                          <span>Trim start</span>
                          <input
                            className="vs-input"
                            type="number"
                            min={0}
                            step={0.1}
                            value={shot.start_s}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              setShots((prev) => prev.map((x) => (x.shot_id === shot.shot_id ? { ...x, start_s: v, duration_s: Math.max(0, x.end_s - v) } : x)));
                              setTimelineDirty(true);
                            }}
                          />
                        </label>
                        <label>
                          <span>Trim end</span>
                          <input
                            className="vs-input"
                            type="number"
                            min={0}
                            step={0.1}
                            max={shot.clip_duration_s || undefined}
                            value={shot.end_s}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              setShots((prev) => prev.map((x) => (x.shot_id === shot.shot_id ? { ...x, end_s: v, duration_s: Math.max(0, v - x.start_s) } : x)));
                              setTimelineDirty(true);
                            }}
                          />
                        </label>
                        <label>
                          <span>Speed</span>
                          <select
                            className="vs-input"
                            value={String(shot.speed ?? (shot.slow_mo ? 0.68 : 1))}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              setShots((prev) => prev.map((x) => (x.shot_id === shot.shot_id ? { ...x, speed: v, slow_mo: v < 1 } : x)));
                              setTimelineDirty(true);
                            }}
                          >
                            <option value="0.5">0.5× Slow-Mo</option>
                            <option value="0.68">0.68× Cinema</option>
                            <option value="1">1× Normal</option>
                          </select>
                        </label>
                        <label>
                          <span>Transition</span>
                          <select
                            className="vs-input"
                            value={shot.transition || "auto"}
                            onChange={(e) => {
                              const v = e.target.value;
                              setShots((prev) => prev.map((x) => (x.shot_id === shot.shot_id ? { ...x, transition: v === "auto" ? null : v } : x)));
                              setTimelineDirty(true);
                            }}
                          >
                            <option value="auto">Theme</option>
                            <option value="dissolve">Dissolve</option>
                            <option value="warm_light_leak">Warm light-leak</option>
                            <option value="film_fade">Film fade</option>
                            <option value="clean_cut">Clean cut</option>
                          </select>
                        </label>
                      </div>
                    </div>
                  ))}
                </div>

                {timelineDirty ? (
                  <div style={{ marginTop: 14 }}>
                    <button
                      type="button"
                      className="vs-btn primary"
                      disabled={isBusy}
                      onClick={() => void handleApplyEditsAndRerender()}
                      style={{ width: "100%" }}
                    >
                      Apply Edits &amp; Re-Render Film
                    </button>
                  </div>
                ) : null}
              </section>
            ) : null}

            {/* Recent Films */}
            {recentProjects.length > 0 ? (
              <section className="vs-card">
                <h2 style={{ fontSize: 15, margin: "0 0 10px" }}>Recent Films</h2>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {recentProjects.map((p) => (
                    <div
                      key={p.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 10,
                        padding: "8px 10px",
                        borderRadius: 8,
                        border: "1px solid var(--line)",
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <b style={{ display: "block", fontSize: 13.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {p.title}
                        </b>
                        <small style={{ color: "var(--muted)", fontSize: 12 }}>
                          {p.event_type} · {p.clips.length} clips · {p.status}
                        </small>
                      </div>
                      <button type="button" className="vs-btn sm" onClick={() => loadExistingProject(p)}>
                        Open
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        </div>
      </main>
    </div>
  );
}

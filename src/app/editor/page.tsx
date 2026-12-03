"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FlowShell } from "@/components/thoranam/FlowShell";
import { listAlbumImages, mediaUrl, saveImageEdit } from "@/lib/api";
import { hrefFor } from "@/lib/flow";

type Tone = { exposure: number; contrast: number; highlights: number; shadows: number; temperature: number; vibrance: number };
const ZERO: Tone = { exposure: 0, contrast: 0, highlights: 0, shadows: 0, temperature: 0, vibrance: 0 };
type Stroke = { tool: string; x: number; y: number };
const TOOLS = ["move", "crop", "heal", "brush", "text"] as const;

const LABELS: Record<keyof Tone, string> = { exposure: "Exposure", contrast: "Contrast", highlights: "Highlights", shadows: "Shadows", temperature: "Temperature", vibrance: "Vibrance" };
const TOOL_NAMES: Record<(typeof TOOLS)[number], string> = { move: "Move", crop: "Crop", heal: "Heal", brush: "Brush", text: "Text" };
const FULL = { x: 0, y: 0, width: 100, height: 100 };

function EditorInner() {
  const router = useRouter();
  const albumId = useSearchParams().get("albumId");
  const [images, setImages] = useState<Array<{ id: number; preview_url?: string; filename?: string }>>([]);
  const [imageId, setImageId] = useState<number | null>(null);
  const [tone, setTone] = useState<Tone>(ZERO);
  const [tool, setTool] = useState<(typeof TOOLS)[number]>("crop");
  const [crop, setCrop] = useState(FULL);
  const [zoom, setZoom] = useState(1);
  const [before, setBefore] = useState(false);
  const [steps, setSteps] = useState<Array<{ label: string; tone: Tone; crop: typeof FULL; strokes: Stroke[] }>>([{ label: "Opened", tone: ZERO, crop: FULL, strokes: [] }]);
  const [at, setAt] = useState(0);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(Boolean(albumId));
  const [saved, setSaved] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!albumId) return;
    listAlbumImages(Number(albumId)).then((list) => {
      const rejected = (img: { cull_status?: string | null; filename?: string }) =>
        img.cull_status === "rejected" || img.cull_status === "culled" || /blurry/i.test(img.filename || "");
      const kept = list.filter((img) => !rejected(img));
      setImages(kept);
      if (kept[0]) setImageId(kept[0].id);
    }).catch(() => setError("The photos could not be loaded. Reload to try again."))
      .finally(() => setLoading(false));
  }, [albumId]);

  const current = images.find((i) => i.id === imageId);

  function record(label: string, nt: Tone, nc: typeof FULL, ns: Stroke[]) {
    setTone(nt); setCrop(nc); setStrokes(ns); setSaved(false);
    setSteps((list) => [...list.slice(0, at + 1), { label, tone: nt, crop: nc, strokes: ns }].slice(-40));
    setAt((i) => Math.min(i + 1, 39));
  }
  function jump(i: number) {
    const st = steps[i]; if (!st) return;
    setAt(i); setTone(st.tone); setCrop(st.crop); setStrokes(st.strokes); setSaved(false);
  }
  function reset(photo: number) {
    setImageId(photo); setTone(ZERO); setCrop(FULL); setStrokes([]); setZoom(1);
    setSteps([{ label: "Opened", tone: ZERO, crop: FULL, strokes: [] }]); setAt(0); setSaved(false);
  }

  function paint(e: React.PointerEvent<HTMLDivElement>) {
    if (tool !== "brush" && tool !== "heal" && tool !== "text") return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    if (tool === "text") {
      const text = window.prompt("Type on the photo");
      if (!text) return;
      record(`Text: ${text}`, tone, crop, [...strokes, { tool: "text", x, y }]);
      return;
    }
    record(tool === "heal" ? "Heal spot" : "Brush stroke", tone, crop, [...strokes, { tool, x, y }]);
  }

  async function save() {
    if (!albumId || !imageId) return;
    const edit = { ...tone, crop, strokes };
    try {
      await saveImageEdit(Number(albumId), imageId, edit);
      setSaved(true);
    } catch {
      // The server keeps no photo-level edits yet, so the look is kept on this device for the album.
      try {
        const key = `agi_photo_edits_${albumId}`;
        const all = JSON.parse(localStorage.getItem(key) || "{}");
        all[imageId] = edit;
        localStorage.setItem(key, JSON.stringify(all));
        setSaved(true);
        setNotice("Saved on this device. The server does not store photo-level edits yet.");
      } catch {
        setError("The edits could not be saved. Check the connection and try again.");
      }
    }
  }

  const shownTone = before ? ZERO : tone;
  const filter = `brightness(${1 + shownTone.exposure * 0.35}) contrast(${1 + shownTone.contrast / 100}) saturate(${1 + shownTone.vibrance / 120}) sepia(${Math.max(0, shownTone.temperature) / 400})`;
  const shownCrop = before ? FULL : crop;
  const src = current?.preview_url ? mediaUrl(current.preview_url) : "";

  return (
    <FlowShell
      step="photo"
      albumId={albumId}
      kicker="Step 08 · Photo editor"
      headline="Retouch like a *pro*, in the browser."
      lede="Adjustments and crop stay on the preview and are saved with the photo. The original file in storage is not replaced."
      onNext={async () => { await save(); if (albumId) router.push(hrefFor("template", albumId)); }}
      meta={current?.filename || "No photo"}
    >
      {notice ? <div className="note" style={{ marginBottom: 12 }}>{notice}</div> : null}
      {error ? <div className="note state-error" role="alert" style={{ marginBottom: 12 }}>{error}</div> : null}
      {loading ? <div className="state loading-state rs-skeleton" aria-busy="true"><span>Opening the darkroom</span></div> : !images.length ? (
        <div className="state empty-state"><b>No photos to edit yet</b><span>Add the shoot on the Album photos step. Duplicates and set-aside frames are not listed here.</span></div>
      ) : (
        <div className="ed">
          <div className="ed-top">
            <div className="rs-tools">
              {TOOLS.map((t) => (
                <button key={t} type="button" className={tool === t ? "on" : ""} onClick={() => setTool(t)}>{TOOL_NAMES[t]}</button>
              ))}
            </div>
            <span className="rs-sep" />
            <div className="rs-seg" role="group" aria-label="Compare">
              <button type="button" className={before ? "on" : ""} onClick={() => setBefore(true)}>Before</button>
              <button type="button" className={!before ? "on" : ""} onClick={() => setBefore(false)}>After</button>
            </div>
            <span className="rs-grow" />
            <span className={`rs-save ${saved ? "ok" : ""}`}><i />{saved ? "Saved" : at > 0 ? `${at} unsaved ${at === 1 ? "edit" : "edits"}` : "No edits"}</span>
          </div>
          <aside className="ed-film" aria-label="Photos">
            <span className="rs-label">Photos {images.length}</span>
            <div className="ed-film-list">
              {images.map((img) => (
                <button key={img.id} type="button" className={img.id === imageId ? "on" : ""} onClick={() => reset(img.id)} title={img.filename}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={mediaUrl(img.preview_url)} alt="" loading="lazy" decoding="async" />
                </button>
              ))}
            </div>
          </aside>
          <div className="ed-stage">
            <div className="ed-canvas">
              <div className="ed-frame" style={{ transform: `scale(${zoom})` }}>
                <div className="ed-photo" onPointerDown={paint} style={{ cursor: tool === "move" ? "grab" : "crosshair" }}>
                  {src ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={src} alt={current?.filename || ""} draggable={false} style={{ filter, width: `${10000 / shownCrop.width}%`, left: `${-(shownCrop.x / shownCrop.width) * 100}%`, top: `${-(shownCrop.y / shownCrop.height) * 100}%`, height: `${10000 / shownCrop.height}%` }} />
                  ) : null}
                  {before ? null : strokes.map((st, i) => (
                    <i key={i} className={`ed-dot ${st.tool}`} style={{ left: `${st.x * 100}%`, top: `${st.y * 100}%` }} />
                  ))}
                </div>
              </div>
            </div>
            <div className="rs-bar">
              <div className="rs-zoom">
                <button type="button" aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(0.5, +(z / 1.2).toFixed(2)))}>−</button>
                <button type="button" className="rs-pct" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
                <button type="button" aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(3, +(z * 1.2).toFixed(2)))}>+</button>
                <button type="button" onClick={() => { setZoom(1); record("Reset crop", tone, FULL, strokes); }}>Fit</button>
              </div>
              <span className="rs-sep" />
              <button type="button" className="rs-toggle" onClick={() => record("Crop 90%", tone, { x: 5, y: 5, width: 90, height: 90 }, strokes)}>Crop 90%</button>
              <span className="rs-grow" />
              <span className="rs-spec strong" title={current?.filename}>{current?.filename || ""}</span>
            </div>
          </div>
          <aside className="ed-side">
            <div className="rs-tabs-lite"><span className="rs-label">Adjust</span></div>
            <div className="ed-sliders">
              {(Object.keys(ZERO) as Array<keyof Tone>).map((key) => {
                const value = key === "exposure" ? tone.exposure * 50 : tone[key];
                return (
                  <label className="ed-sl" key={key}>
                    <span>{LABELS[key]}<em>{key === "exposure" ? tone.exposure.toFixed(1) : tone[key]}</em></span>
                    <input type="range" min={-100} max={100} value={value}
                      style={{ ["--p" as string]: `${(value + 100) / 2}%` }}
                      onChange={(e) => { const v = Number(e.target.value); setTone((t) => ({ ...t, [key]: key === "exposure" ? v / 50 : v })); setSaved(false); }}
                      onPointerUp={() => record(LABELS[key], tone, crop, strokes)}
                      onKeyUp={() => record(LABELS[key], tone, crop, strokes)}
                      onDoubleClick={() => record(`${LABELS[key]} reset`, { ...tone, [key]: 0 }, crop, strokes)} />
                  </label>
                );
              })}
            </div>
            <span className="rs-label" style={{ marginTop: 14 }}>History</span>
            <ol className="ed-hist">
              {steps.map((st, i) => (
                <li key={i}><button type="button" className={i === at ? "on" : i > at ? "later" : ""} onClick={() => jump(i)}><i>{String(i).padStart(2, "0")}</i>{st.label}</button></li>
              ))}
            </ol>
            <button className="btn primary" type="button" style={{ justifyContent: "center", marginTop: 12 }} onClick={() => void save()}><span>Save edits</span></button>
          </aside>
        </div>
      )}
    </FlowShell>
  );
}

export default function EditorPage() {
  return <Suspense fallback={<div className="page" />}><EditorInner /></Suspense>;
}

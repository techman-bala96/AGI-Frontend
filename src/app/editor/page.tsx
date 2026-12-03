"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FlowShell } from "@/components/thoranam/FlowShell";
import { listAlbumImages, saveImageEdit } from "@/lib/api";
import { hrefFor } from "@/lib/flow";

type Tone = { exposure: number; contrast: number; highlights: number; shadows: number; temperature: number; vibrance: number };
const ZERO: Tone = { exposure: 0, contrast: 0, highlights: 0, shadows: 0, temperature: 0, vibrance: 0 };
const TOOLS = ["move", "crop", "heal", "brush", "text"] as const;

function EditorInner() {
  const router = useRouter();
  const albumId = useSearchParams().get("albumId");
  const [images, setImages] = useState<Array<{ id: number; preview_url?: string; filename?: string }>>([]);
  const [imageId, setImageId] = useState<number | null>(null);
  const [tone, setTone] = useState<Tone>(ZERO);
  const [tool, setTool] = useState<(typeof TOOLS)[number]>("crop");
  const [crop, setCrop] = useState({ x: 0, y: 0, width: 100, height: 100 });
  const [history, setHistory] = useState<string[]>(["Open"]);
  const [strokes, setStrokes] = useState<Array<{ tool: string; x: number; y: number }>>([]);
  const [error, setError] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!albumId) return;
    listAlbumImages(Number(albumId)).then((list) => {
      const rejected = (img: { cull_status?: string | null; filename?: string }) =>
        img.cull_status === "rejected" || img.cull_status === "culled" || /blurry/i.test(img.filename || "");
      const kept = list.filter((img) => !rejected(img));
      setImages(kept);
      const first = kept[0];
      if (first) setImageId(first.id);
      setStrokes([]);
    }).catch((e) => setError(e instanceof Error ? e.message : "No photos"));
  }, [albumId]);

  const current = images.find((i) => i.id === imageId);

  useEffect(() => {
    const canvas = canvasRef.current;
    const src = current?.preview_url;
    if (!canvas || !src) return;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      imgRef.current = img;
      draw(img);
    };
    img.src = src;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.preview_url, tone, crop, strokes]);

  function draw(img: HTMLImageElement) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const maxW = 900;
    const scale = Math.min(1, maxW / img.naturalWidth);
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    ctx.filter = `brightness(${1 + tone.exposure * 0.35}) contrast(${1 + tone.contrast / 100}) saturate(${1 + tone.vibrance / 120})`;
    const sx = (crop.x / 100) * img.naturalWidth;
    const sy = (crop.y / 100) * img.naturalHeight;
    const sw = (crop.width / 100) * img.naturalWidth;
    const sh = (crop.height / 100) * img.naturalHeight;
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    ctx.filter = "none";
    for (const stroke of strokes) {
      ctx.beginPath();
      ctx.fillStyle = stroke.tool === "heal" ? "rgba(246,185,59,.35)" : "rgba(226,70,47,.55)";
      ctx.arc(stroke.x * canvas.width, stroke.y * canvas.height, stroke.tool === "heal" ? 18 : 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function paint(e: React.PointerEvent<HTMLCanvasElement>) {
    if (tool !== "brush" && tool !== "heal" && tool !== "text") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    if (tool === "text") {
      const text = window.prompt("Type on the photo");
      if (!text) return;
      setHistory((h) => [...h, `Text: ${text}`]);
      setStrokes((s) => [...s, { tool: "text", x, y }]);
      return;
    }
    setStrokes((s) => [...s, { tool, x, y }]);
    setHistory((h) => [...h, tool]);
  }

  function nudge(key: keyof Tone, delta: number) {
    setTone((t) => ({ ...t, [key]: t[key] + delta }));
    setHistory((h) => [...h, key]);
  }

  async function save() {
    if (!albumId || !imageId) return;
    await saveImageEdit(Number(albumId), imageId, { ...tone, crop, strokes });
    setHistory((h) => [...h, "Saved"]);
  }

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
      {error ? <div className="note">{error}</div> : null}
      {!images.length ? <div className="note">Upload album photos before editing.</div> : (
        <div className="editor rv">
          <div className="optbar">
            {TOOLS.map((t) => (
              <button key={t} type="button" className={`fld ${tool === t ? "on" : ""}`} onClick={() => setTool(t)}>{t}</button>
            ))}
            <span className="tb-sp" />
            <span className="fld mono">{current?.filename}</span>
          </div>
          <div className="tools">
            {TOOLS.map((t) => (
              <button key={t} type="button" className={tool === t ? "on" : ""} onClick={() => setTool(t)} aria-label={t}>{t.slice(0, 1).toUpperCase()}</button>
            ))}
          </div>
          <div className="canvas">
            <canvas ref={canvasRef} style={{ maxWidth: "100%", height: "auto", touchAction: "none" }} onPointerDown={paint} />
            <div className="zoom">
              <button type="button" onClick={() => setCrop({ x: 5, y: 5, width: 90, height: 90 })}>−</button>
              <span>{tool}</span>
              <button type="button" onClick={() => setCrop({ x: 0, y: 0, width: 100, height: 100 })}>+</button>
            </div>
          </div>
          <div className="panels">
            <div className="panel">
              <h5>Adjust</h5>
              {(Object.keys(ZERO) as Array<keyof Tone>).map((key) => (
                <div className="sl" key={key}>
                  <span>{key}</span>
                  <input type="range" min={-100} max={100} value={key === "exposure" ? tone.exposure * 50 : tone[key]} onChange={(e) => {
                    const v = Number(e.target.value);
                    setTone((t) => ({ ...t, [key]: key === "exposure" ? v / 50 : v }));
                  }} />
                  <span className="v">{key === "exposure" ? tone.exposure.toFixed(1) : tone[key]}</span>
                </div>
              ))}
              <button className="btn" type="button" onClick={() => nudge("exposure", 0.1)}>Exposure +</button>
            </div>
            <div className="panel">
              <h5>Photos<span>{images.length}</span></h5>
              {images.map((img) => (
                <button key={img.id} type="button" className={`layer ${img.id === imageId ? "on" : ""}`} onClick={() => { setImageId(img.id); setTone(ZERO); setCrop({ x: 0, y: 0, width: 100, height: 100 }); }}>
                  <span>{img.filename || `Photo ${img.id}`}</span>
                </button>
              ))}
            </div>
            <div className="panel">
              <h5>History</h5>
              <div className="hist">{history.slice(-6).map((h, i) => <span key={i} className={i === history.slice(-6).length - 1 ? "on" : ""}>{h}</span>)}</div>
              <button className="btn" type="button" style={{ marginTop: 8 }} onClick={() => void save()}>Save edits</button>
            </div>
          </div>
        </div>
      )}
    </FlowShell>
  );
}

export default function EditorPage() {
  return <Suspense fallback={<div className="page">Loading…</div>}><EditorInner /></Suspense>;
}

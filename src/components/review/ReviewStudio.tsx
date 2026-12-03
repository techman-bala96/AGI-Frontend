"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { mediaUrl, renderPreview, saveAlbumEdits } from "@/lib/api";
import {
  History,
  addHeal,
  alignFrames,
  applyNotes,
  cssFilter,
  defaultBackground,
  defaultFrame,
  defaultPhoto,
  distributeFrames,
  exportAdjustments,
  photoOps,
  snap,
  type BackgroundEdit,
  type FrameEdit,
  type PhotoEdit,
  type ReviewDoc,
  type TextLayer,
} from "@/lib/review/editModel";

type SlotIn = {
  id: number;
  slot_id_in_layout: string;
  x_pct?: number;
  y_pct?: number;
  width_pct?: number;
  height_pct?: number;
  z_index?: number;
  preview_url?: string;
  rotation?: number;
  crop_data?: { x?: number; y?: number; width?: number; height?: number } | null;
  edit_params?: Record<string, unknown> | null;
  instructions?: Record<string, unknown> | null;
};

const TOOLS = [
  ["move", "Move"],
  ["tone", "Tone"],
  ["color", "Colour"],
  ["fix", "Retouch"],
  ["frame", "Slot"],
  ["ground", "Ground"],
  ["layers", "Layers"],
] as const;

function docFromSlots(slots: SlotIn[]): ReviewDoc {
  const photos: Record<string, PhotoEdit> = {};
  const frames: Record<string, FrameEdit> = {};
  const notes: Record<string, string> = {};
  for (const slot of slots) {
    const id = String(slot.id);
    const saved = (slot.edit_params?.review || {}) as { photo?: Partial<PhotoEdit>; frame?: Partial<FrameEdit>; notes?: string };
    const photo = { ...defaultPhoto(), ...(saved.photo || {}) };
    if (slot.crop_data) {
      photo.x = Number(slot.crop_data.x || 0);
      photo.y = Number(slot.crop_data.y || 0);
      photo.scale = Number(slot.crop_data.width ? 100 / Number(slot.crop_data.width) : photo.scale);
    }
    photo.rotate = slot.rotation || photo.rotate;
    photos[id] = photo;
    frames[id] = defaultFrame({
      x: slot.x_pct || 0,
      y: slot.y_pct || 0,
      w: slot.width_pct || 20,
      h: slot.height_pct || 20,
      z: slot.z_index || 0,
      ...(saved.frame || {}),
    });
    const instructionNotes = String(slot.instructions?.edit_notes || "");
    notes[id] = saved.notes || instructionNotes;
  }
  return { photos, frames, background: defaultBackground(), texts: [], notes };
}

export function ReviewStudio({
  albumId,
  slots,
  sheets,
  sheetIndex = 0,
  onPickSheet,
  onSave,
}: {
  albumId?: number;
  slots: SlotIn[];
  sheets?: Array<{ id: number; slots: SlotIn[] }>;
  sheetIndex?: number;
  onPickSheet?: (index: number) => void;
  onSave: (slotId: number, body: { edit_params: Record<string, unknown>; crop_data: { x: number; y: number; width: number; height: number }; rotation: number }) => void;
}) {
  const history = useRef<History | null>(null);
  const [doc, setDoc] = useState<ReviewDoc>(() => docFromSlots(slots));
  const [tool, setTool] = useState<(typeof TOOLS)[number][0]>("tone");
  const [active, setActive] = useState(String(slots[0]?.id || ""));
  const [selected, setSelected] = useState<string[]>(active ? [active] : []);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [before, setBefore] = useState(false);
  const [guide, setGuide] = useState<number | null>(null);
  const [proxy, setProxy] = useState<Record<string, string>>({});
  const [proxyFile, setProxyFile] = useState<Record<string, File>>({});
  const [pixelSize, setPixelSize] = useState<Record<string, { width: number; height: number }>>({});
  const [rendered, setRendered] = useState<Record<string, string>>({});
  const [historyLabels, setHistoryLabels] = useState<string[]>(["Opened"]);
  const [brush, setBrush] = useState<"heal" | "clone" | "spot">("spot");
  const histogram = useRef<HTMLCanvasElement | null>(null);
  const saveTimer = useRef<number | null>(null);

  const slotKey = slots.map((slot) => `${slot.id}:${slot.preview_url || ""}`).join(",");
  useEffect(() => {
    const start = docFromSlots(slots);
    history.current = new History(start);
    setDoc(start);
    if (slots[0]) {
      setActive(String(slots[0].id));
      setSelected([String(slots[0].id)]);
    }
    // The sheet identity is the slot ids. A new array from the parent must not wipe an edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slotKey]);

  function commit(next: ReviewDoc) {
    history.current?.push(next);
    setDoc(next);
    setHistoryLabels((labels) => [...labels, tool].slice(-12));
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => persist(next, active), 350);
  }

  function persist(current: ReviewDoc, id: string) {
    const slotId = Number(id);
    const photo = current.photos[id];
    const frame = current.frames[id];
    if (!photo || !frame) return;
    const adjustments = exportAdjustments(photo);
    onSave(slotId, {
      edit_params: {
        ...adjustments,
        review: { photo, frame, notes: current.notes[id] || "", background: current.background, texts: current.texts },
      },
      crop_data: { x: photo.x, y: photo.y, width: 100 / (photo.scale || 100), height: 100 / (photo.scale || 100) },
      rotation: photo.rotate,
    });
  }

  function patchPhoto(partial: Partial<PhotoEdit>) {
    const photo = { ...(doc.photos[active] || defaultPhoto()), ...partial };
    commit({ ...doc, photos: { ...doc.photos, [active]: photo } });
  }

  function patchFrame(partial: Partial<FrameEdit>) {
    const frame = doc.frames[active];
    if (!frame || frame.locked) return;
    commit({ ...doc, frames: { ...doc.frames, [active]: { ...frame, ...partial } } });
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const meta = event.metaKey || event.ctrlKey;
      if (meta && event.key.toLowerCase() === "z") {
        event.preventDefault();
        const next = event.shiftKey ? history.current?.redo() : history.current?.undo();
        if (next) setDoc(next);
      }
      if (event.key === "0" && !event.metaKey) setZoom(1);
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      if (!doc.frames[active] || doc.frames[active].locked) return;
      const nudge = event.shiftKey ? 2 : 0.5;
      if (event.key === "ArrowLeft") patchFrame({ x: doc.frames[active].x - nudge });
      if (event.key === "ArrowRight") patchFrame({ x: doc.frames[active].x + nudge });
      if (event.key === "ArrowUp") patchFrame({ y: doc.frames[active].y - nudge });
      if (event.key === "ArrowDown") patchFrame({ y: doc.frames[active].y + nudge });
      if (event.key === "[") patchFrame({ z: doc.frames[active].z - 1 });
      if (event.key === "]") patchFrame({ z: doc.frames[active].z + 1 });
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const ordered = useMemo(
    () => Object.entries(doc.frames).sort((a, b) => a[1].z - b[1].z),
    [doc.frames]
  );
  const photo = doc.photos[active] || defaultPhoto();
  const frame = doc.frames[active];
  const shown = before ? defaultPhoto() : photo;
  const filter = cssFilter(shown);
  const ops = photoOps(shown, pixelSize[active]);

  useEffect(() => {
    let cancel = false;
    for (const slot of slots) {
      if (!slot.preview_url || proxyFile[String(slot.id)]) continue;
      const token = localStorage.getItem("album_builder_token");
      const url = mediaUrl(slot.preview_url);
      void fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
        .then((response) => response.blob())
        .then(async (blob) => {
          if (cancel) return;
          const file = new File([blob], `${slot.id}.jpg`, { type: blob.type || "image/jpeg" });
          const bitmap = await createImageBitmap(blob);
          const size = { width: bitmap.width, height: bitmap.height };
          bitmap.close();
          if (cancel) return;
          setPixelSize((current) => ({ ...current, [String(slot.id)]: size }));
          setProxyFile((current) => ({ ...current, [String(slot.id)]: file }));
          setProxy((current) => ({ ...current, [String(slot.id)]: URL.createObjectURL(file) }));
        })
        .catch(() => undefined);
    }
    return () => { cancel = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slotKey]);

  useEffect(() => {
    const image = proxy[active];
    const canvas = histogram.current;
    if (!image || !canvas) return;
    const picture = new Image();
    picture.onload = () => {
      const sample = document.createElement("canvas");
      sample.width = 64;
      sample.height = 64;
      const context = sample.getContext("2d");
      if (!context) return;
      context.drawImage(picture, 0, 0, 64, 64);
      const data = context.getImageData(0, 0, 64, 64).data;
      const bins = new Array(32).fill(0);
      for (let i = 0; i < data.length; i += 4) {
        const luma = (data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722) / 255;
        bins[Math.min(31, Math.floor(luma * 32))] += 1;
      }
      const peak = Math.max(...bins, 1);
      const plot = canvas.getContext("2d");
      if (!plot) return;
      plot.clearRect(0, 0, canvas.width, canvas.height);
      plot.fillStyle = "#F6B93B";
      bins.forEach((count, index) => {
        const height = (count / peak) * canvas.height;
        plot.fillRect(index * (canvas.width / 32), canvas.height - height, canvas.width / 32 - 1, height);
      });
    };
    picture.src = image;
  }, [proxy, active, rendered]);

  useEffect(() => {
    const file = proxyFile[active];
    if (!file || before) return;
    const handle = window.setTimeout(() => {
      void renderPreview(file, ops).then((result) => {
        setRendered((current) => ({ ...current, [active]: result.url }));
        if (albumId) void saveAlbumEdits(albumId, ops).catch(() => undefined);
      }).catch(() => undefined);
    }, 200);
    return () => window.clearTimeout(handle);
  }, [active, albumId, before, proxyFile, JSON.stringify(ops)]);

  function onSheetPointer(event: React.PointerEvent<HTMLButtonElement>) {
    if (!frame || frame.locked) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const startX = event.clientX;
    const startY = event.clientY;
    const origin = { ...frame };
    const photoOrigin = { ...photo };
    function move(ev: PointerEvent) {
      const dx = ((ev.clientX - startX) / bounds.width) * 100;
      const dy = ((ev.clientY - startY) / bounds.height) * 100;
      if (tool === "frame") {
        const x = snap(origin.x + dx, [0, 50 - origin.w / 2, 100 - origin.w]).value;
        const y = snap(origin.y + dy, [0, 50 - origin.h / 2, 100 - origin.h]).value;
        setGuide(x === origin.x + dx ? null : x);
        setDoc((current) => ({ ...current, frames: { ...current.frames, [active]: { ...origin, x, y } } }));
      } else {
        setDoc((current) => ({
          ...current,
          photos: { ...current.photos, [active]: { ...photoOrigin, x: photoOrigin.x + dx, y: photoOrigin.y + dy } },
        }));
      }
    }
    function up() {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      setDoc((current) => {
        history.current?.push(current);
        persist(current, active);
        return current;
      });
      setGuide(null);
    }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  function slider(label: string, key: keyof PhotoEdit, min: number, max: number, step = 0.01) {
    return (
      <label className="review-slider">
        {label}
        <input
          aria-label={label}
          type="range"
          min={min}
          max={max}
          step={step}
          value={Number(photo[key])}
          onChange={(e) => patchPhoto({ [key]: Number(e.target.value) } as Partial<PhotoEdit>)}
        />
      </label>
    );
  }

  const film = sheets?.length ? sheets : [{ id: 0, slots }];

  return (
    <div className="review desk" data-testid="review-studio">
      <aside className="desk-film" aria-label="Spreads">
        <p className="desk-kicker">Spreads</p>
        {film.map((sheet, index) => {
          const thumb = sheet.slots.map((slot) => proxy[String(slot.id)] || (slot.preview_url ? mediaUrl(slot.preview_url) : "")).find(Boolean);
          return (
            <button
              key={sheet.id || index}
              type="button"
              className={`desk-page ${index === sheetIndex ? "on" : ""}`}
              onClick={() => onPickSheet?.(index)}
            >
              <span className="desk-mini">
                {thumb ? <img src={thumb} alt="" /> : <i />}
                <b />
              </span>
              <em>{String(index + 1).padStart(2, "0")}</em>
            </button>
          );
        })}
      </aside>
      <div className="desk-stage">
      <div className="review-tools" role="toolbar" aria-label="Review tools">
        {TOOLS.map(([id, label]) => (
          <button key={id} type="button" className={tool === id ? "on" : ""} data-testid={`tool-${id}`} onClick={() => setTool(id)}>{label}</button>
        ))}
        <button type="button" data-testid="tool-undo" onClick={() => { const next = history.current?.undo(); if (next) setDoc(next); }}>Undo</button>
        <button type="button" data-testid="tool-redo" onClick={() => { const next = history.current?.redo(); if (next) setDoc(next); }}>Redo</button>
        <button type="button" data-testid="tool-before" className={before ? "on" : ""} onClick={() => setBefore((value) => !value)}>{before ? "After" : "Before"}</button>
        <ol className="review-history" data-testid="history-list">
          {historyLabels.map((label, index) => <li key={`${label}-${index}`}>{label}</li>)}
        </ol>
      </div>
      <div className="table-scene">
      <div
        className="review-stage"
        data-testid="review-stage"
        onWheel={(event) => {
          event.preventDefault();
          setZoom((value) => Math.min(3, Math.max(0.4, value + (event.deltaY < 0 ? 0.08 : -0.08))));
        }}
      >
        <div className="rulers" aria-hidden="true"><span className="ruler-x" /><span className="ruler-y" /></div>
        <div className="review-spread" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, background: doc.background.gradient || doc.background.color, opacity: doc.background.opacity, filter: doc.background.blur ? `blur(${doc.background.blur}px)` : undefined }}>
          <i className="paper-fold" aria-hidden="true" />
          {doc.background.texture ? <div className="review-texture" /> : null}
          {guide != null ? <div className="review-guide" style={{ left: `${guide}%` }} /> : null}
          {ordered.map(([id, item]) => {
            const stored = slots.find((slot) => String(slot.id) === id)?.preview_url;
            const image = rendered[id] || proxy[id] || (stored ? mediaUrl(stored) : "");
            const look = id === active && !before ? photo : (doc.photos[id] || defaultPhoto());
            return (
              <button
                key={id}
                type="button"
                className={`review-slot ${id === active ? "on" : ""}`}
                data-testid="review-slot"
                style={{
                  left: `${item.x}%`, top: `${item.y}%`, width: `${item.w}%`, height: `${item.h}%`,
                  zIndex: item.z, opacity: item.opacity, borderRadius: item.radius,
                  border: item.stroke ? `${item.stroke}px solid ${item.strokeColor}` : undefined,
                  boxShadow: item.shadow ? `0 ${item.shadow}px ${item.shadow * 2}px rgba(0,0,0,.45)` : undefined,
                  mixBlendMode: item.blend as React.CSSProperties["mixBlendMode"],
                  transform: `rotate(${item.rotate}deg)`,
                }}
                onPointerDown={id === active && tool !== "fix" ? onSheetPointer : undefined}
                onClick={(event) => {
                  const next = event.shiftKey ? Array.from(new Set([...selected, id])) : [id];
                  setSelected(next);
                  setActive(id);
                  if (tool !== "fix" || id !== active) return;
                  const bounds = (event.currentTarget as HTMLButtonElement).getBoundingClientRect();
                  const x = ((event.clientX - bounds.left) / bounds.width) * 100;
                  const y = ((event.clientY - bounds.top) / bounds.height) * 100;
                  patchPhoto(addHeal(photo, { x, y, r: 18, kind: brush }));
                }}
              >
                {image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={image}
                    alt=""
                    draggable={false}
                    style={{
                      filter: rendered[id] ? undefined : id === active ? filter : cssFilter(look),
                      transform: `translate(${look.x}%, ${look.y}%) scale(${(look.flipX ? -1 : 1) * look.scale / 100}, ${(look.flipY ? -1 : 1) * look.scale / 100}) rotate(${look.rotate}deg)`,
                    }}
                  />
                ) : <span>{slots.find((slot) => String(slot.id) === id)?.slot_id_in_layout}</span>}
                {look.vignette > 0 ? <i className="review-vignette" style={{ opacity: look.vignette }} /> : null}
                {look.grain > 0 ? <i className="review-grain" style={{ opacity: Math.min(0.55, look.grain) }} /> : null}
                {doc.notes[id] ? <em className="edit-badge">Notes</em> : null}
                {look.heal.map((dab, index) => (
                  <i key={`${dab.x}-${index}`} className="review-heal" style={{ left: `${dab.x}%`, top: `${dab.y}%`, width: dab.r * 2, height: dab.r * 2 }} />
                ))}
              </button>
            );
          })}
          {doc.texts.map((text) => (
            <div key={text.id} className="review-text" style={{ left: `${text.x}%`, top: `${text.y}%`, fontSize: text.size }}>{text.text}</div>
          ))}
        </div>
        <div className="review-zoom">
          <button type="button" aria-label="Zoom out" onClick={() => setZoom((value) => Math.max(0.4, value - 0.1))}>−</button>
          <span>{Math.round(zoom * 100)}%</span>
          <button type="button" aria-label="Zoom in" onClick={() => setZoom((value) => Math.min(3, value + 0.1))}>+</button>
          <button type="button" aria-label="Pan left" onClick={() => setPan((value) => ({ ...value, x: value.x - 20 }))}>Pan</button>
        </div>
      </div>
      </div>
      </div>
      <aside className="review-panel desk-inspector" data-testid="review-panel">
        {(
          <section className={tool === "move" ? "on" : ""}>
            <h3>Transform</h3>
            {slider("Move X", "x", -40, 40, 1)}
            {slider("Move Y", "y", -40, 40, 1)}
            {slider("Scale", "scale", 50, 180, 1)}
            {slider("Rotate", "rotate", -180, 180, 1)}
            <div className="rule-picks">
              <button type="button" data-testid="flip-x" className={photo.flipX ? "on" : ""} onClick={() => patchPhoto({ flipX: !photo.flipX })}>Flip horizontal</button>
              <button type="button" data-testid="flip-y" className={photo.flipY ? "on" : ""} onClick={() => patchPhoto({ flipY: !photo.flipY })}>Flip vertical</button>
            </div>
          </section>
        )}
        {(
          <section className={tool === "tone" ? "on" : ""}>
            <h3>Light</h3>
            <canvas ref={histogram} data-testid="histogram" width={220} height={64} className="review-histogram" />
            {slider("Exposure", "exposure", -1, 1)}
            {slider("Contrast", "contrast", 0.5, 1.8)}
            {slider("Highlights", "highlights", -1, 1)}
            {slider("Shadows", "shadows", -1, 1)}
            {slider("White balance", "temperature", -100, 100, 1)}
            {slider("Tint", "tint", -100, 100, 1)}
          </section>
        )}
        {(
          <section className={tool === "color" ? "on" : ""}>
            <h3>Colour</h3>
            <svg data-testid="curves" viewBox="0 0 100 100" className="review-curves">
              <polyline points={`0,100 50,${100 - photo.curvesMid * 50} 100,0`} fill="none" stroke="#F6B93B" strokeWidth="3" />
            </svg>
            {slider("Saturation", "saturation", 0, 2)}
            {slider("Vibrance", "vibrance", -1, 1)}
            <h3>Tone curve</h3>
            {slider("Curves mid", "curvesMid", 0.6, 1.6)}
            {slider("Levels black", "levelsBlack", 0, 0.4)}
            {slider("Levels white", "levelsWhite", 0.6, 1)}
            {slider("Gamma", "levelsGamma", 0.6, 1.6)}
            {slider("Hue", "hue", -180, 180, 1)}
            {slider("HSL saturation", "hslSat", 0, 2)}
            {slider("Lightness", "lightness", -0.5, 0.5)}
            <div className="rule-picks">
              {([
                ["bw", "B&W"],
                ["grayscale", "Grayscale"],
                ["sepia", "Sepia"],
                ["duotone", "Duotone"],
                ["warm", "Warm"],
                ["cool", "Cool"],
              ] as const).map(([key, label]) => (
                <button key={key} type="button" data-testid={`look-${key}`} className={photo[key] ? "on" : ""} onClick={() => patchPhoto({ [key]: !photo[key] })}>{label}</button>
              ))}
            </div>
          </section>
        )}
        {(
          <section>
            <h3>Black and white</h3>
            <div className="rule-picks">
              <button type="button" className={photo.matte ? "on" : ""} onClick={() => patchPhoto({ matte: !photo.matte })}>Matte</button>
              <button type="button" className={photo.bw ? "on" : ""} onClick={() => patchPhoto({ bw: !photo.bw })}>Black and white</button>
            </div>
            {slider("Grain", "grain", 0, 1)}
            {slider("Vignette", "vignette", 0, 1)}
          </section>
        )}
        {(
          <section className={tool === "fix" ? "on" : ""}>
            <h3>Retouch</h3>
            <div className="rule-picks">
              {(["heal", "clone", "spot"] as const).map((mode) => (
                <button key={mode} type="button" data-testid={`brush-${mode}`} className={brush === mode ? "on" : ""} onClick={() => setBrush(mode)}>{mode}</button>
              ))}
            </div>
            {slider("Sharpen", "sharpen", 0, 1)}
            {slider("Denoise", "denoise", 0, 1)}
            {slider("Blur", "blur", 0, 8, 0.1)}
            <button
              type="button"
              data-testid="spot-heal"
              onClick={() => patchPhoto(addHeal(photo, { x: 30 + photo.heal.length * 8, y: 40, r: 8 }))}
            >
              Spot heal
            </button>
            <p className="muted">{photo.heal.length} heal dabs on this photo.</p>
            <label className="btn">
              Load proxy
              <input
                data-testid="load-proxy"
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setProxyFile((current) => ({ ...current, [active]: file }));
                  setProxy((current) => ({ ...current, [active]: URL.createObjectURL(file) }));
                }}
              />
            </label>
            <button type="button" data-testid="reset-photo" onClick={() => patchPhoto(defaultPhoto())}>Reset photo</button>
          </section>
        )}
        {frame ? (
          <section className={tool === "frame" ? "on" : ""}>
            <h3>Crop</h3>
            <label className="review-slider">Width <input aria-label="Slot width" type="range" min={5} max={90} value={frame.w} onChange={(e) => patchFrame({ w: Number(e.target.value) })} /></label>
            <label className="review-slider">Height <input aria-label="Slot height" type="range" min={5} max={90} value={frame.h} onChange={(e) => patchFrame({ h: Number(e.target.value) })} /></label>
            <h3>Frame</h3>
            <label className="review-slider">Corners <input aria-label="Corner radius" type="range" min={0} max={40} value={frame.radius} onChange={(e) => patchFrame({ radius: Number(e.target.value) })} /></label>
            <label className="review-slider">Stroke <input aria-label="Stroke" type="range" min={0} max={12} value={frame.stroke} onChange={(e) => patchFrame({ stroke: Number(e.target.value) })} /></label>
            <label className="review-slider">Shadow <input aria-label="Shadow" type="range" min={0} max={24} value={frame.shadow} onChange={(e) => patchFrame({ shadow: Number(e.target.value) })} /></label>
            <label className="review-slider">Opacity <input aria-label="Opacity" type="range" min={0.2} max={1} step={0.05} value={frame.opacity} onChange={(e) => patchFrame({ opacity: Number(e.target.value) })} /></label>
            <label className="review-slider">Slot rotate <input aria-label="Slot rotate" type="range" min={-30} max={30} value={frame.rotate} onChange={(e) => patchFrame({ rotate: Number(e.target.value) })} /></label>
            <div className="rule-picks">
              {["normal", "multiply", "screen", "overlay"].map((mode) => (
                <button key={mode} type="button" className={frame.blend === mode ? "on" : ""} onClick={() => patchFrame({ blend: mode })}>{mode}</button>
              ))}
              <button type="button" data-testid="slot-lock" className={frame.locked ? "on" : ""} onClick={() => commit({ ...doc, frames: { ...doc.frames, [active]: { ...frame, locked: !frame.locked } } })}>{frame.locked ? "Unlock" : "Lock"}</button>
              <button type="button" data-testid="align-left" onClick={() => commit({ ...doc, frames: alignFrames(doc.frames, selected, "left") })}>Align left</button>
              <button type="button" data-testid="distribute-x" onClick={() => commit({ ...doc, frames: distributeFrames(doc.frames, selected, "x") })}>Distribute</button>
              <button type="button" data-testid="swap-slots" onClick={() => {
                const other = selected.find((id) => id !== active);
                if (!other) return;
                commit({
                  ...doc,
                  photos: { ...doc.photos, [active]: doc.photos[other] || defaultPhoto(), [other]: doc.photos[active] || defaultPhoto() },
                });
              }}>Swap photos</button>
              <button type="button" onClick={() => patchFrame({ z: frame.z + 1 })}>Forward</button>
            </div>
          </section>
        ) : null}
        {(
          <section className={tool === "ground" ? "on" : ""}>
            <h3>Background</h3>
            <label className="review-slider">Colour <input aria-label="Background colour" type="color" value={doc.background.color} onChange={(e) => commit({ ...doc, background: { ...doc.background, color: e.target.value, gradient: "" } })} /></label>
            <button type="button" data-testid="gradient" onClick={() => commit({ ...doc, background: { ...doc.background, gradient: "linear-gradient(135deg,#F6B93B,#E2462F)" } })}>Gradient</button>
            <button type="button" data-testid="texture" onClick={() => commit({ ...doc, background: { ...doc.background, texture: !doc.background.texture } })}>Texture</button>
            <label className="review-slider">Blur <input aria-label="Background blur" type="range" min={0} max={12} value={doc.background.blur} onChange={(e) => commit({ ...doc, background: { ...doc.background, blur: Number(e.target.value) } })} /></label>
            <label className="review-slider">Ground opacity <input aria-label="Background opacity" type="range" min={0.3} max={1} step={0.05} value={doc.background.opacity} onChange={(e) => commit({ ...doc, background: { ...doc.background, opacity: Number(e.target.value) } })} /></label>
          </section>
        )}
        {(
          <section className={tool === "layers" ? "on" : ""}>
            <h3>Layers</h3>
            {ordered.map(([id, item]) => (
              <button key={id} type="button" className={id === active ? "on" : ""} onClick={() => { setActive(id); setSelected([id]); }}>
                {slots.find((slot) => String(slot.id) === id)?.slot_id_in_layout} · z{item.z}
              </button>
            ))}
            <button type="button" data-testid="add-text" onClick={() => {
              const text: TextLayer = { id: `t-${doc.texts.length + 1}`, text: "Caption", x: 8, y: 8, size: 18 };
              commit({ ...doc, texts: [...doc.texts, text] });
            }}>Add text</button>
            <label className="review-slider">
              Treatment notes
              <textarea
                aria-label="Treatment notes"
                value={doc.notes[active] || ""}
                onChange={(e) => setDoc({ ...doc, notes: { ...doc.notes, [active]: e.target.value } })}
              />
            </label>
            <button type="button" data-testid="apply-notes" onClick={() => patchPhoto(applyNotes(photo, doc.notes[active] || ""))}>Apply notes</button>
            <button type="button" data-testid="revert-notes" onClick={() => patchPhoto(defaultPhoto())}>Revert treatment</button>
            {doc.notes[active] ? <p className="muted">Notes are on this slot and can be reverted.</p> : null}
          </section>
        )}
      </aside>
    </div>
  );
}

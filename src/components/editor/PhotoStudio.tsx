"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { listAlbumImages, listAlbumSheets, mediaUrl, updateSlotAssignment, type AlbumSheet, type AlbumSlot } from "@/lib/api";
import { FIT, GROUPS, PRESETS, ZERO_ADJUST, filterParts, type Adjust, type Transform } from "./photoAdjust";

type Img = { id: number; preview_url?: string; filename?: string };
type State = { adjust: Adjust; transform: Transform; imageId: number | null };
const BLENDS = ["normal", "multiply", "screen", "overlay", "soft-light", "luminosity"];

function canvasOf(sheet: AlbumSheet | undefined) {
  const c = (sheet?.layout_json as { canvas?: { width?: number; height?: number } } | null | undefined)?.canvas;
  return { w: c?.width || 8400, h: c?.height || 4500 };
}

function stateOf(slot: AlbumSlot | null): State {
  const ep = ((slot as unknown as { edit_params?: { studio?: Partial<Adjust> } })?.edit_params?.studio) || {};
  const cd = (slot?.crop_data as { studio?: Partial<Transform> } | null | undefined)?.studio || {};
  return { adjust: { ...ZERO_ADJUST, ...ep }, transform: { ...FIT, ...cd }, imageId: slot?.image_id ?? null };
}

export function PhotoStudio({ albumId }: { albumId: string | null }) {
  const [sheets, setSheets] = useState<AlbumSheet[]>([]);
  const [images, setImages] = useState<Img[]>([]);
  const [slotId, setSlotId] = useState<number | null>(null);
  const [state, setState] = useState<State>({ adjust: ZERO_ADJUST, transform: FIT, imageId: null });
  const [past, setPast] = useState<State[]>([]);
  const [future, setFuture] = useState<State[]>([]);
  const [before, setBefore] = useState(false);
  const [swap, setSwap] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ x: number; y: number; t: Transform } | null>(null);

  const load = useCallback(async () => {
    if (!albumId) return;
    const [s, imgs] = await Promise.all([listAlbumSheets(Number(albumId)), listAlbumImages(Number(albumId)).catch(() => [])]);
    const sorted = [...s].sort((a, b) => a.order - b.order);
    setSheets(sorted);
    setImages(imgs.filter((i) => i.cull_status !== "rejected"));
    setSlotId((cur) => cur ?? sorted.flatMap((x) => x.slots).find((x) => x.image_id)?.id ?? sorted[0]?.slots[0]?.id ?? null);
  }, [albumId]);
  useEffect(() => { load().catch(() => setNotice("Could not load the album.")); }, [load]);

  const all = useMemo(() => sheets.flatMap((s, i) => s.slots.map((slot) => ({ slot, sheet: s, sheetNo: i + 1 }))), [sheets]);
  const cur = all.find((x) => x.slot.id === slotId) || null;
  useEffect(() => {
    setState(stateOf(cur?.slot || null));
    setPast([]);
    setFuture([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slotId, sheets]);

  const photo = images.find((i) => i.id === state.imageId);
  const photoUrl = photo?.preview_url ? mediaUrl(photo.preview_url) : cur?.slot.preview_url ? mediaUrl(cur.slot.preview_url) : "";
  const cv = canvasOf(cur?.sheet);
  const aspect = cur?.slot.width_pct && cur.slot.height_pct ? (cur.slot.width_pct * cv.w) / (cur.slot.height_pct * cv.h) : 1.5;

  function commit(next: Partial<State>) {
    setPast((p) => [...p.slice(-80), state]);
    setFuture([]);
    setState((s) => ({ ...s, ...next, adjust: { ...s.adjust, ...(next.adjust || {}) }, transform: { ...s.transform, ...(next.transform || {}) } }));
  }
  const setAdj = (k: keyof Adjust, v: number | string) => commit({ adjust: { ...state.adjust, [k]: v } as Adjust });
  const setTf = (p: Partial<Transform>) => commit({ transform: { ...state.transform, ...p } });
  function undo() {
    if (!past.length) return;
    setFuture((f) => [state, ...f]);
    setState(past[past.length - 1]);
    setPast((p) => p.slice(0, -1));
  }
  function redo() {
    if (!future.length) return;
    setPast((p) => [...p, state]);
    setState(future[0]);
    setFuture((f) => f.slice(1));
  }
  function copy() {
    localStorage.setItem("agi_adjust_clipboard", JSON.stringify(state.adjust));
    setNotice("Adjustments copied.");
  }
  function paste() {
    try {
      const raw = localStorage.getItem("agi_adjust_clipboard");
      if (raw) commit({ adjust: { ...ZERO_ADJUST, ...JSON.parse(raw) } });
    } catch {
      setNotice("Nothing to paste.");
    }
  }
  async function save() {
    if (!cur) return;
    setBusy(true);
    setNotice("");
    try {
      const a = state.adjust;
      await updateSlotAssignment(cur.slot.id, {
        image_id: state.imageId ?? undefined,
        rotation: state.transform.rotation,
        crop_data: { ...(cur.slot.crop_data || {}), studio: state.transform },
        edit_params: {
          studio: a,
          brightness: a.brightness / 100,
          contrast: a.contrast / 100,
          saturation: a.preset === "bw" ? 0 : 1 + a.saturation / 100,
          exposure: a.exposure / 100,
          temperature: a.temperature / 100,
        },
      });
      setNotice("Saved.");
      await load();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Could not save");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    function key(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "SELECT") return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      if (e.key === "\\") setBefore((b) => !b);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const f = filterParts(state.adjust);
  const t = state.transform;
  const imgStyle: React.CSSProperties = before ? {} : {
    transform: `translate(${t.x}%, ${t.y}%) rotate(${t.rotation}deg) scale(${t.scale * (t.flip_x ? -1 : 1)}, ${t.scale * (t.flip_y ? -1 : 1)})`,
    filter: "url(#ps-filter)",
    opacity: state.adjust.opacity / 100,
    mixBlendMode: state.adjust.blend as React.CSSProperties["mixBlendMode"],
  };

  return (
    <div className="ps" data-testid="photo-studio">
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
        <filter id="ps-filter" colorInterpolationFilters="sRGB">
          <feComponentTransfer>
            <feFuncR type="linear" slope={f.r} intercept={f.intercept} />
            <feFuncG type="linear" slope={f.g} intercept={f.intercept} />
            <feFuncB type="linear" slope={f.b} intercept={f.intercept} />
          </feComponentTransfer>
          <feComponentTransfer>
            <feFuncR type="table" tableValues={f.table} />
            <feFuncG type="table" tableValues={f.table} />
            <feFuncB type="table" tableValues={f.table} />
          </feComponentTransfer>
          <feColorMatrix type="saturate" values={String(f.sat)} />
          <feColorMatrix type="matrix" values={f.sepia} />
          <feConvolveMatrix order="3" kernelMatrix={f.kernel} preserveAlpha="true" />
          <feGaussianBlur stdDeviation={f.blur} />
        </filter>
      </svg>
      <aside className="ps-slots">
        <h3>Slots</h3>
        {sheets.map((s, i) => (
          <div key={s.id}>
            <div className="ps-sheet">Sheet {i + 1}</div>
            {s.slots.map((slot, j) => (
              <button key={slot.id} type="button" className={"ps-slot" + (slot.id === slotId ? " on" : "")} onClick={() => setSlotId(slot.id)}>
                <span className="dot" style={{ background: slot.image_id ? "var(--leaf)" : "var(--line2)" }} />
                Slot {j + 1}
              </button>
            ))}
          </div>
        ))}
        {!sheets.length ? <p className="c-muted" style={{ fontSize: 13 }}>Choose a template and fill the album first.</p> : null}
      </aside>
      <section className="ps-center">
        <div className="ps-bar">
          <button className="c-btn sm ghost" type="button" onClick={undo} disabled={!past.length}>Undo</button>
          <button className="c-btn sm ghost" type="button" onClick={redo} disabled={!future.length}>Redo</button>
          <span className="tc-sep" />
          <button className={"c-btn sm " + (before ? "solid" : "ghost")} type="button" onClick={() => setBefore((b) => !b)}>Before / After</button>
          <button className="c-btn sm ghost" type="button" onClick={() => commit({ adjust: ZERO_ADJUST })}>Reset adjustments</button>
          <button className="c-btn sm ghost" type="button" onClick={() => commit({ transform: FIT })}>Reset fit</button>
          <span className="tc-sep" />
          <button className="c-btn sm ghost" type="button" onClick={copy}>Copy</button>
          <button className="c-btn sm ghost" type="button" onClick={paste}>Paste</button>
          <span style={{ flex: 1 }} />
          {notice ? <span className="c-tag ok">{notice}</span> : null}
          <button className="c-btn sm solid" type="button" disabled={busy || !cur} onClick={() => void save()}>{busy ? "Saving…" : "Save"}</button>
        </div>
        <div className="ps-stage">
          <div
            className="ps-frame"
            ref={frameRef}
            style={{ aspectRatio: String(aspect) }}
            onPointerDown={(e) => { (e.target as Element).setPointerCapture?.(e.pointerId); dragRef.current = { x: e.clientX, y: e.clientY, t: state.transform }; setPast((p) => [...p.slice(-80), state]); setFuture([]); }}
            onPointerMove={(e) => {
              const d = dragRef.current;
              const box = frameRef.current?.getBoundingClientRect();
              if (!d || !box) return;
              setState((s) => ({ ...s, transform: { ...s.transform, x: d.t.x + ((e.clientX - d.x) / box.width) * 100, y: d.t.y + ((e.clientY - d.y) / box.height) * 100 } }));
            }}
            onPointerUp={() => { dragRef.current = null; }}
            onWheel={(e) => setState((s) => ({ ...s, transform: { ...s.transform, scale: Math.max(0.2, Math.min(6, s.transform.scale * (e.deltaY < 0 ? 1.05 : 0.95))) } }))}
          >
            {photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photoUrl} alt="" draggable={false} style={imgStyle} />
            ) : <span className="c-muted">No photo in this slot. Use Swap photo.</span>}
            {!before && state.adjust.vignette ? <div className="ps-vig" style={{ opacity: state.adjust.vignette / 100 }} /> : null}
            {before ? <span className="ps-badge">Before</span> : null}
          </div>
        </div>
        <div className="ps-transform">
          <label>Zoom <input type="range" min={20} max={400} value={Math.round(t.scale * 100)} onChange={(e) => setTf({ scale: Number(e.target.value) / 100 })} /></label>
          <label>Rotate <input type="range" min={-45} max={45} step={0.5} value={t.rotation} onChange={(e) => setTf({ rotation: Number(e.target.value) })} /></label>
          <button className="c-btn sm ghost" type="button" onClick={() => setTf({ rotation: (t.rotation + 90) % 360 })}>⟳ 90°</button>
          <button className="c-btn sm ghost" type="button" onClick={() => setTf({ flip_x: !t.flip_x })}>Flip H</button>
          <button className="c-btn sm ghost" type="button" onClick={() => setTf({ flip_y: !t.flip_y })}>Flip V</button>
          <button className="c-btn sm" type="button" onClick={() => setSwap((v) => !v)}>Swap photo</button>
        </div>
        {swap ? (
          <div className="ps-swap">
            {images.map((img) => (
              <button key={img.id} type="button" className={img.id === state.imageId ? "on" : ""} onClick={() => { commit({ imageId: img.id, transform: FIT }); setSwap(false); }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {img.preview_url ? <img src={mediaUrl(img.preview_url)} alt="" /> : null}
              </button>
            ))}
            {!images.length ? <span className="c-muted">No uploaded photos.</span> : null}
          </div>
        ) : null}
      </section>
      <aside className="ps-side">
        <section className="tc-panel">
          <h3>Presets</h3>
          <div className="tc-row" style={{ margin: 0 }}>
            {PRESETS.map((p) => (
              <button key={p.id} type="button" className={"c-chip" + (state.adjust.preset === p.id ? " on" : "")} onClick={() => commit({ adjust: { ...ZERO_ADJUST, ...p.adjust, preset: p.id } })}>{p.label}</button>
            ))}
          </div>
        </section>
        {GROUPS.map((g) => (
          <section key={g.title} className="tc-panel">
            <h3>{g.title}</h3>
            {g.keys.map(([k, label, min, max]) => (
              <label key={k} className="ps-slider">
                <span>{label}</span>
                <input type="range" min={min} max={max} value={state.adjust[k] as number} onChange={(e) => setState((s) => ({ ...s, adjust: { ...s.adjust, [k]: Number(e.target.value) } }))} onPointerDown={() => { setPast((p) => [...p.slice(-80), state]); setFuture([]); }} onDoubleClick={() => setAdj(k, k === "opacity" ? 100 : 0)} />
                <b>{state.adjust[k] as number}</b>
              </label>
            ))}
            {g.title === "Detail & effects" ? (
              <label className="ps-slider"><span>Blend</span>
                <select value={state.adjust.blend} onChange={(e) => setAdj("blend", e.target.value)}>{BLENDS.map((b) => <option key={b}>{b}</option>)}</select>
                <b />
              </label>
            ) : null}
          </section>
        ))}
      </aside>
    </div>
  );
}

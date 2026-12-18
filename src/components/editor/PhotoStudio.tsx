"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getAlbum, listAlbumImages, listAlbumSheets, mediaUrl, setBackgroundConfig, updateSlotAssignment, type AlbumSheet, type AlbumSlot } from "@/lib/api";
import { FIT, GROUPS, PRESETS, ZERO_ADJUST, filterParts, type Adjust, type Transform } from "./photoAdjust";

type Img = { id: number; preview_url?: string; filename?: string };
type State = { adjust: Adjust; transform: Transform; imageId: number | null };
const TEMPLATE_COLOURS = [
  { label: "Plain", hex: "" },
  { label: "Mild grey", hex: "#E5E7EB" },
  { label: "Soft ivory", hex: "#F5F0E6" },
  { label: "Warm sand", hex: "#E9DCC9" },
  { label: "Charcoal", hex: "#3A3A3C" },
];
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
  const [tint, setTint] = useState<string>("");
  const [mtab, setMtab] = useState<"" | "slots" | "looks" | "adjust" | "crop" | "photos">("");
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{ d: number; scale: number } | null>(null);
  const tapRef = useRef<{ key: string; t: number }>({ key: "", t: 0 });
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
  useEffect(() => {
    if (!albumId) return;
    getAlbum(Number(albumId)).then((a) => { const h = a.background_config?.global_default_hex; setTint(typeof h === "string" ? h : ""); }).catch(() => undefined);
  }, [albumId]);
  async function saveTint(hex: string) {
    setTint(hex);
    if (!albumId) return;
    const rgb = hex ? [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(",") : "";
    try {
      await setBackgroundConfig(Number(albumId), { global_default_hex: hex, global_default_rgb: rgb });
      setNotice(hex ? "Template colour " + hex + " saved for the whole album." : "Template back to its plain colour.");
    } catch {
      setNotice("Could not save the template colour.");
    }
  }
  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(""), 2600);
    return () => window.clearTimeout(t);
  }, [notice]);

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
      if (!raw) { setNotice("Nothing to paste. Copy adjustments first."); return; }
      commit({ adjust: { ...ZERO_ADJUST, ...JSON.parse(raw) } });
      setNotice("Adjustments pasted.");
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
        // A photo already placed in another slot is exchanged, never used twice.
        swap: state.imageId != null && state.imageId !== cur.slot.image_id,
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

  const resetOf = (k: keyof Adjust) => (k === "opacity" ? 100 : 0);
  /** Double-click (mouse) or double-tap (touch) puts a slider back to its default. */
  function tapReset(k: keyof Adjust) {
    const now = Date.now();
    if (tapRef.current.key === k && now - tapRef.current.t < 320) { setAdj(k, resetOf(k)); tapRef.current = { key: "", t: 0 }; }
    else tapRef.current = { key: k, t: now };
  }
  function slider(k: keyof Adjust, label: string, min: number, max: number) {
    return (
      <label key={k} className="ps-slider" onDoubleClick={() => setAdj(k, resetOf(k))}>
        <span>{label}</span>
        <input type="range" min={min} max={max} value={state.adjust[k] as number} aria-label={label}
          onChange={(e) => setState((s) => ({ ...s, adjust: { ...s.adjust, [k]: Number(e.target.value) } }))}
          onPointerDown={() => { setPast((p) => [...p.slice(-80), state]); setFuture([]); }}
          onPointerUp={(e) => { if (e.pointerType !== "mouse") tapReset(k); }} />
        <b>{state.adjust[k] as number}</b>
      </label>
    );
  }
  const presetChips = PRESETS.map((p) => (
    <button key={p.id} type="button" className={"c-chip" + (state.adjust.preset === p.id ? " on" : "")} onClick={() => commit({ adjust: { ...ZERO_ADJUST, ...p.adjust, preset: p.id } })}>{p.label}</button>
  ));
  const swapThumbs = (cls: string) => images.map((img) => (
    <button key={img.id} type="button" className={cls + (img.id === state.imageId ? " on" : "")} aria-label={"Use photo " + (img.filename || img.id)} onClick={() => { commit({ imageId: img.id, transform: FIT }); setSwap(false); setMtab(""); setNotice("Photo swapped. Save to keep it."); }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {img.preview_url ? <img src={mediaUrl(img.preview_url)} alt="" /> : null}
    </button>
  ));
  const sheetHead = (title: string) => (
    <div className="ps-sheet-h"><b>{title}</b><button type="button" onClick={() => setMtab("")}>Done</button></div>
  );
  const tab = (id: typeof mtab, label: string, icon: React.ReactNode) => (
    <button type="button" className={mtab === id ? "on" : ""} aria-pressed={mtab === id} onClick={() => setMtab((m) => (m === id ? "" : id))}>{icon}{label}</button>
  );

  function onFrameDown(e: React.PointerEvent) {
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setPast((p) => [...p.slice(-80), state]);
    setFuture([]);
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinchRef.current = { d: Math.hypot(a.x - b.x, a.y - b.y), scale: state.transform.scale };
      dragRef.current = null;
    } else {
      dragRef.current = { x: e.clientX, y: e.clientY, t: state.transform };
    }
  }
  function onFrameMove(e: React.PointerEvent) {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pin = pinchRef.current;
    if (pin && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const scale = Math.max(0.2, Math.min(6, pin.scale * (Math.hypot(a.x - b.x, a.y - b.y) / Math.max(1, pin.d))));
      setState((s) => ({ ...s, transform: { ...s.transform, scale } }));
      return;
    }
    const d = dragRef.current;
    const box = frameRef.current?.getBoundingClientRect();
    if (!d || !box) return;
    setState((s) => ({ ...s, transform: { ...s.transform, x: d.t.x + ((e.clientX - d.x) / box.width) * 100, y: d.t.y + ((e.clientY - d.y) / box.height) * 100 } }));
  }
  function onFrameUp(e: React.PointerEvent) {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinchRef.current = null;
    dragRef.current = null;
  }

  const I = {
    undo: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></svg>,
    redo: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m15 14 5-5-5-5" /><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" /></svg>,
    compare: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M12 4v16" /><path d="M12 4h6a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3h-6z" fill="currentColor" opacity=".25" /></svg>,
    copy: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="8" y="8" width="12" height="12" rx="2.5" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></svg>,
    paste: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="5" y="5" width="14" height="16" rx="2.5" /><path d="M9 5V3.5h6V5" /><path d="M9 12h6M9 16h4" strokeLinecap="round" /></svg>,
    slots: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="4" width="8" height="7" rx="1.5" /><rect x="13" y="4" width="8" height="16" rx="1.5" /><rect x="3" y="13" width="8" height="7" rx="1.5" /></svg>,
    looks: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="9" cy="10" r="5" /><circle cx="15" cy="10" r="5" /><circle cx="12" cy="15" r="5" /></svg>,
    adjust: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>,
    crop: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M6 2v14a2 2 0 0 0 2 2h14" /><path d="M2 6h14a2 2 0 0 1 2 2v14" /></svg>,
    photos: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m3 16 5-5 4 4 3-3 6 6" /><circle cx="16" cy="9" r="1.5" /></svg>,
  };

  return (
    <div className="ps" data-testid="photo-studio" data-mtab={mtab}>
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
      <div className="ps-scrim" onClick={() => setMtab("")} aria-hidden="true" />
      <aside className="ps-slots" aria-label="Slots">
        {sheetHead("Slots")}
        <h3>Slots</h3>
        {sheets.map((s, i) => (
          <div key={s.id}>
            <div className="ps-sheet">Sheet {i + 1}</div>
            {s.slots.map((slot, j) => (
              <button key={slot.id} type="button" className={"ps-slot" + (slot.id === slotId ? " on" : "")} onClick={() => { setSlotId(slot.id); setMtab(""); }}>
                <span className="dot" style={{ background: slot.image_id ? "var(--leaf)" : "var(--line2)" }} />
                Slot {j + 1}
              </button>
            ))}
          </div>
        ))}
        {!sheets.length ? <p className="c-muted" style={{ fontSize: 13, padding: "0 12px" }}>Choose a template and fill the album first.</p> : null}
      </aside>
      <section className="ps-center">
        <div className="ps-bar">
          <div className="ps-bar-tools" data-testid="ps-bar-tools">
          <button className="c-btn sm ghost ic-btn" type="button" onClick={undo} disabled={!past.length} title="Undo (Ctrl+Z)" aria-label="Undo">{I.undo}</button>
          <button className="c-btn sm ghost ic-btn" type="button" onClick={redo} disabled={!future.length} title="Redo (Ctrl+Shift+Z)" aria-label="Redo">{I.redo}</button>
          <button className={"c-btn sm ic-btn " + (before ? "solid" : "ghost")} type="button" onClick={() => setBefore((b) => !b)} title="Before / after (\\)" aria-label="Before / After" aria-pressed={before}>{I.compare}</button>
          <button className="c-btn sm ghost ic-btn" type="button" onClick={copy} title="Copy adjustments" aria-label="Copy adjustments">{I.copy}</button>
          <button className="c-btn sm ghost ic-btn" type="button" onClick={paste} title="Paste adjustments" aria-label="Paste adjustments">{I.paste}</button>
          <span className="tc-sep desk" />
          <button className="c-btn sm ghost" type="button" onClick={() => commit({ adjust: ZERO_ADJUST })} title="Reset all adjustments">Reset</button>
          <button className="c-btn sm ghost" type="button" onClick={() => commit({ transform: FIT })} title="Reset position, zoom and rotation">Fit</button>
          </div>
          <button className="c-btn sm solid ps-save" type="button" data-testid="ps-save" disabled={busy || !cur} onClick={() => void save()}>{busy ? "Saving…" : "Save"}</button>
        </div>
        <div className="ps-stage">
          <div
            className="ps-frame"
            ref={frameRef}
            style={{ aspectRatio: String(aspect) }}
            onPointerDown={onFrameDown}
            onPointerMove={onFrameMove}
            onPointerUp={onFrameUp}
            onPointerCancel={onFrameUp}
            onDoubleClick={() => commit({ transform: FIT })}
            onWheel={(e) => setState((s) => ({ ...s, transform: { ...s.transform, scale: Math.max(0.2, Math.min(6, s.transform.scale * (e.deltaY < 0 ? 1.05 : 0.95))) } }))}
            data-testid="ps-frame"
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
          <label>Zoom <input type="range" min={20} max={400} value={Math.round(t.scale * 100)} onChange={(e) => setTf({ scale: Number(e.target.value) / 100 })} onDoubleClick={() => setTf({ scale: 1 })} aria-label="Zoom" /></label>
          <label>Rotate <input type="range" min={-45} max={45} step={0.5} value={t.rotation} onChange={(e) => setTf({ rotation: Number(e.target.value) })} onDoubleClick={() => setTf({ rotation: 0 })} aria-label="Rotate" /></label>
          <button className="c-btn sm ghost" type="button" onClick={() => setTf({ rotation: (t.rotation + 90) % 360 })}>⟳ 90°</button>
          <button className="c-btn sm ghost" type="button" onClick={() => setTf({ flip_x: !t.flip_x })}>Flip H</button>
          <button className="c-btn sm ghost" type="button" onClick={() => setTf({ flip_y: !t.flip_y })}>Flip V</button>
          <button className={"c-btn sm" + (swap ? " solid" : "")} type="button" onClick={() => setSwap((v) => !v)} aria-expanded={swap}>Swap photo</button>
        </div>
        {swap ? (
          <div className="ps-swap">
            {swapThumbs("")}
            {!images.length ? <span className="c-muted">No uploaded photos.</span> : null}
          </div>
        ) : null}
        <nav className="ps-mtabs" aria-label="Editing tools">
          {tab("slots", "Slots", I.slots)}
          {tab("looks", "Looks", I.looks)}
          {tab("adjust", "Adjust", I.adjust)}
          {tab("crop", "Crop", I.crop)}
          {tab("photos", "Photos", I.photos)}
        </nav>
      </section>
      <aside className="ps-side" aria-label="Adjustments">
        {sheetHead("Adjust")}
        <section className="tc-panel ps-tint" data-testid="editor-template-colour">
          <h3>Template colour <small>whole album</small></h3>
          <div className="ps-tint-row">
            {TEMPLATE_COLOURS.map((c) => (
              <button key={c.label} type="button" className={"ps-tint-sw" + (tint.toUpperCase() === c.hex ? " on" : "")} aria-label={"Template colour " + c.label} title={c.label} aria-pressed={tint.toUpperCase() === c.hex} onClick={() => void saveTint(c.hex)} style={{ background: c.hex || "linear-gradient(135deg,#fff 45%,#d6d3cd 45%,#d6d3cd 55%,#fff 55%)" }} />
            ))}
            <label className="ps-tint-sw pick" title="Custom RGB">
              <input type="color" value={tint || "#FFFFFF"} onChange={(e) => void saveTint(e.target.value.toUpperCase())} aria-label="Custom template colour" />
            </label>
          </div>
          <p className="ps-tint-note">{tint ? tint.toUpperCase() : "Plain original"} · shown on every sheet in Review and the print PDF. Photos keep their own colour.</p>
        </section>
        <section className="tc-panel presets">
          <h3>Presets</h3>
          <div className="tc-row" style={{ margin: 0 }}>{presetChips}</div>
        </section>
        {GROUPS.map((g) => (
          <section key={g.title} className="tc-panel">
            <h3>{g.title}</h3>
            {g.keys.map(([k, label, min, max]) => slider(k, label, min, max))}
            {g.title === "Detail & effects" ? (
              <label className="ps-slider"><span>Blend</span>
                <select value={state.adjust.blend} onChange={(e) => setAdj("blend", e.target.value)} aria-label="Blend">{BLENDS.map((b) => <option key={b}>{b}</option>)}</select>
                <b />
              </label>
            ) : null}
          </section>
        ))}
      </aside>
      <div className="ps-msheet looks" aria-label="Looks">
        {sheetHead("Looks")}
        <div className="row">{presetChips}</div>
      </div>
      <div className="ps-msheet crop" aria-label="Crop and rotate">
        {sheetHead("Crop & rotate")}
        <label className="ps-slider"><span>Zoom</span><input type="range" min={20} max={400} value={Math.round(t.scale * 100)} onChange={(e) => setTf({ scale: Number(e.target.value) / 100 })} aria-label="Zoom" /><b>{Math.round(t.scale * 100)}</b></label>
        <label className="ps-slider"><span>Rotate</span><input type="range" min={-45} max={45} step={0.5} value={t.rotation} onChange={(e) => setTf({ rotation: Number(e.target.value) })} aria-label="Rotate" /><b>{t.rotation}</b></label>
        <div className="row">
          <button className="c-btn sm" type="button" onClick={() => setTf({ rotation: (t.rotation + 90) % 360 })}>⟳ 90°</button>
          <button className="c-btn sm" type="button" onClick={() => setTf({ flip_x: !t.flip_x })}>Flip H</button>
          <button className="c-btn sm" type="button" onClick={() => setTf({ flip_y: !t.flip_y })}>Flip V</button>
          <button className="c-btn sm" type="button" onClick={() => commit({ transform: FIT })}>Fit</button>
        </div>
      </div>
      <div className="ps-msheet photos" aria-label="Swap photo">
        {sheetHead("Swap photo")}
        <div className="thumbs">{swapThumbs("")}</div>
        {!images.length ? <p className="c-muted" style={{ padding: "0 14px" }}>No uploaded photos.</p> : null}
      </div>
      {notice ? <div className="c-toast" role="status">{notice}</div> : null}
    </div>
  );
}

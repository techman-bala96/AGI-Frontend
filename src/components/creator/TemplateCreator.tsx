"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createMyTemplateSet, me } from "@/lib/api";
import { EVENT_OPTIONS, categoryLabel } from "@/lib/eventCategories";
import { BLENDS, FONTS, SIZES, newLayer, starterDesign, uid, type Design, type Layer, type LayerType, type SlotShape } from "./design";

type Drag = { id: string; mode: "move" | "resize"; sx: number; sy: number; start: Layer; before: Design } | null;

function clamp(n: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, n));
}

function shapeRadius(l: Layer) {
  if (l.shape === "pill") return Math.min(l.w, l.h) / 2;
  if (l.shape === "rounded") return clamp(l.radius, 0, Math.min(l.w, l.h) / 2);
  return 0;
}

function Num({ label, value, onChange, step = 1 }: { label: string; value: number; onChange: (n: number) => void; step?: number }) {
  return (
    <label className="tc-num">
      <span>{label}</span>
      <input type="number" step={step} value={Number.isFinite(value) ? Math.round(value * 100) / 100 : 0} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

export function TemplateCreator() {
  const [design, setDesign] = useState<Design>(() => starterDesign());
  const [size, setSize] = useState("15x28");
  const [selected, setSelected] = useState<string | null>(null);
  const [past, setPast] = useState<Design[]>([]);
  const [future, setFuture] = useState<Design[]>([]);
  const [zoom, setZoom] = useState(0.1);
  const [snap, setSnap] = useState(true);
  const [guides, setGuides] = useState(true);
  const [grid, setGrid] = useState(150);
  const [drag, setDrag] = useState<Drag>(null);
  const [event, setEvent] = useState("wedding");
  const [categories, setCategories] = useState<string[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [msheet, setMsheet] = useState<"" | "add" | "layers">("");
  const svgRef = useRef<SVGSVGElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const { width: CW, height: CH } = design.canvas;

  useEffect(() => {
    me().then((u) => setIsAdmin(u.role === "ADMIN")).catch(() => setIsAdmin(false));
  }, []);

  const fit = useCallback(() => {
    const box = wrapRef.current?.getBoundingClientRect();
    if (!box) return;
    setZoom(Math.max(0.03, Math.min((box.width - 80) / CW, (box.height - 80) / CH)));
  }, [CW, CH]);
  useEffect(() => { fit(); }, [fit]);

  const commit = useCallback((next: Design | ((d: Design) => Design)) => {
    setDesign((cur) => {
      const out = typeof next === "function" ? (next as (d: Design) => Design)(cur) : next;
      setPast((p) => [...p.slice(-60), cur]);
      setFuture([]);
      return out;
    });
  }, []);

  function undo() {
    setPast((p) => {
      if (!p.length) return p;
      const prev = p[p.length - 1];
      setFuture((f) => [design, ...f]);
      setDesign(prev);
      return p.slice(0, -1);
    });
  }
  function redo() {
    setFuture((f) => {
      if (!f.length) return f;
      setPast((p) => [...p, design]);
      setDesign(f[0]);
      return f.slice(1);
    });
  }

  const layer = design.layers.find((l) => l.id === selected) || null;
  const update = (id: string, patch: Partial<Layer>) => commit((d) => ({ ...d, layers: d.layers.map((l) => (l.id === id ? { ...l, ...patch } : l)) }));

  function add(type: LayerType, shape: SlotShape = "rect") {
    const n = design.layers.filter((l) => l.type === type).length + 1;
    const l = newLayer(type, design.canvas, { shape, name: (type === "slot" ? "Slot " : type === "text" ? "Text " : type === "background" ? "Background " : "Shape ") + n });
    commit((d) => ({ ...d, layers: type === "background" ? [l, ...d.layers] : [...d.layers, l] }));
    setSelected(l.id);
  }
  function remove(id: string) {
    commit((d) => ({ ...d, layers: d.layers.filter((l) => l.id !== id) }));
    if (selected === id) setSelected(null);
  }
  function duplicate(id: string) {
    const src = design.layers.find((l) => l.id === id);
    if (!src) return;
    const copy = { ...src, id: uid(), name: src.name + " copy", x: src.x + 120, y: src.y + 120, slot_info: { ...src.slot_info } };
    commit((d) => {
      const i = d.layers.findIndex((l) => l.id === id);
      const layers = [...d.layers];
      layers.splice(i + 1, 0, copy);
      return { ...d, layers };
    });
    setSelected(copy.id);
  }
  function move(id: string, dir: 1 | -1) {
    commit((d) => {
      const i = d.layers.findIndex((l) => l.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= d.layers.length) return d;
      const layers = [...d.layers];
      [layers[i], layers[j]] = [layers[j], layers[i]];
      return { ...d, layers };
    });
  }
  function align(how: "left" | "hcenter" | "right" | "top" | "vcenter" | "bottom") {
    if (!layer) return;
    const p: Partial<Layer> = {};
    if (how === "left") p.x = 0;
    if (how === "hcenter") p.x = Math.round((CW - layer.w) / 2);
    if (how === "right") p.x = CW - layer.w;
    if (how === "top") p.y = 0;
    if (how === "vcenter") p.y = Math.round((CH - layer.h) / 2);
    if (how === "bottom") p.y = CH - layer.h;
    update(layer.id, p);
  }
  function distribute(axis: "x" | "y") {
    const slots = design.layers.filter((l) => l.type === "slot" && !l.locked).sort((a, b) => a[axis] - b[axis]);
    if (slots.length < 3) return;
    const first = slots[0][axis];
    const last = slots[slots.length - 1][axis];
    const stepv = (last - first) / (slots.length - 1);
    const pos = new Map(slots.map((l, i) => [l.id, Math.round(first + stepv * i)]));
    commit((d) => ({ ...d, layers: d.layers.map((l) => (pos.has(l.id) ? { ...l, [axis]: pos.get(l.id)! } : l)) }));
  }
  function changeSize(next: string) {
    const s = SIZES[next];
    if (!s) return;
    setSize(next);
    commit((d) => ({ ...d, canvas: { ...d.canvas, width: s.w * 300, height: s.h * 300 } }));
  }

  const snapv = useCallback((v: number) => (snap ? Math.round(v / grid) * grid : Math.round(v)), [snap, grid]);

  function toCanvas(e: { clientX: number; clientY: number }) {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const r = svg.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * CW, y: ((e.clientY - r.top) / r.height) * CH };
  }
  function startDrag(e: React.PointerEvent, l: Layer, mode: "move" | "resize") {
    e.stopPropagation();
    setSelected(l.id);
    if (l.locked) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const p = toCanvas(e);
    setDrag({ id: l.id, mode, sx: p.x, sy: p.y, start: l, before: design });
  }
  function onMove(e: React.PointerEvent) {
    if (!drag) return;
    const p = toCanvas(e);
    const dx = p.x - drag.sx;
    const dy = p.y - drag.sy;
    const s = drag.start;
    const patch: Partial<Layer> = drag.mode === "move"
      ? { x: snapv(s.x + dx), y: snapv(s.y + dy) }
      : { w: Math.max(60, snapv(s.w + dx)), h: Math.max(60, snapv(s.h + dy)) };
    setDesign((d) => ({ ...d, layers: d.layers.map((l) => (l.id === drag.id ? { ...l, ...patch } : l)) }));
  }

  useEffect(() => {
    function key(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d" && selected) { e.preventDefault(); duplicate(selected); }
      if ((e.key === "Delete" || e.key === "Backspace") && selected) remove(selected);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  async function save() {
    setBusy(true);
    setNotice("");
    try {
      const out = await createMyTemplateSet({ name: design.name, event, categories, design: { ...design, name: design.name } });
      setNotice(out.status === "published" ? (out.visibility === "private" ? "Saved. Only you can use this template." : "Saved for every user.") : "Saved as a draft. Add at least one slot.");
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Could not save");
    } finally {
      setBusy(false);
    }
  }

  const option = EVENT_OPTIONS.find((o) => o.slug === event) || EVENT_OPTIONS[0];
  const slotCount = useMemo(() => design.layers.filter((l) => l.type === "slot" && l.visible).length, [design.layers]);
  const hpx = 1 / zoom; // one screen pixel in canvas units

  function addFromSheet(type: LayerType, shape?: SlotShape) {
    add(type, shape);
    setMsheet("");
  }

  function paintFor(l: Layer) {
    return l.gradient.on && l.type !== "slot" ? `url(#g-${l.id})` : l.fill;
  }

  return (
    <div className="tc" data-msheet={msheet}>
      <div className="tc-scrim" onClick={() => setMsheet("")} aria-hidden="true" />
      <header className="tc-top">
        <a className="tc-back" href="/dashboard">←</a>
        <input className="tc-name" value={design.name} onChange={(e) => setDesign((d) => ({ ...d, name: e.target.value }))} aria-label="Template name" />
        <select className="c-select sm" value={event} onChange={(e) => { setEvent(e.target.value); setCategories([]); }} aria-label="Event">
          {EVENT_OPTIONS.map((o) => <option key={o.slug} value={o.slug}>{o.title}</option>)}
        </select>
        <select className="c-select sm desk" value={size} onChange={(e) => changeSize(e.target.value)} aria-label="Spread size">
          {Object.keys(SIZES).map((s) => <option key={s} value={s}>{s.replace("x", " × ")} in</option>)}
        </select>
        <span className="sp" />
        <button className="c-btn sm ghost" type="button" onClick={undo} disabled={!past.length} title="Undo (Ctrl+Z)">Undo</button>
        <button className="c-btn sm ghost" type="button" onClick={redo} disabled={!future.length} title="Redo (Ctrl+Shift+Z)">Redo</button>
        <span className="tc-sep desk" />
        <button className="c-btn sm ghost" type="button" onClick={() => setZoom((z) => z / 1.25)} aria-label="Zoom out">−</button>
        <span className="tc-zoom">{Math.round(zoom * 100 * 3)}%</span>
        <button className="c-btn sm ghost" type="button" onClick={() => setZoom((z) => z * 1.25)} aria-label="Zoom in">+</button>
        <button className="c-btn sm ghost" type="button" onClick={fit}>Fit</button>
        <span className="tc-sep" />
        <label className="tc-toggle"><input type="checkbox" checked={snap} onChange={(e) => setSnap(e.target.checked)} /> Snap</label>
        <label className="tc-toggle"><input type="checkbox" checked={guides} onChange={(e) => setGuides(e.target.checked)} /> Guides</label>
        <span className="c-tag">{isAdmin ? "Global" : "Private"}</span>
        <button className="c-btn sm solid desk" type="button" disabled={busy} onClick={() => void save()}>{busy ? "Saving…" : "Save as template set"}</button>
      </header>
      <div className="tc-body">
        <nav className="tc-tools" aria-label="Add layer">
          <div className="tc-sheet-h"><b>Add layer</b><button type="button" onClick={() => setMsheet("")}>Done</button></div>
          <span className="tc-tools-h">Slots</span>
          <button type="button" onClick={() => addFromSheet("slot", "rect")} title="Rectangle slot"><i className="ic rect" />Rect</button>
          <button type="button" onClick={() => addFromSheet("slot", "rounded")} title="Rounded slot"><i className="ic rounded" />Rounded</button>
          <button type="button" onClick={() => addFromSheet("slot", "pill")} title="Pill slot"><i className="ic pill" />Pill</button>
          <button type="button" onClick={() => addFromSheet("slot", "ellipse")} title="Circle / ellipse slot"><i className="ic ellipse" />Ellipse</button>
          <span className="tc-tools-h">Design</span>
          <button type="button" onClick={() => addFromSheet("text")} title="Text"><i className="ic text">T</i>Text</button>
          <button type="button" onClick={() => addFromSheet("shape", "rect")} title="Shape"><i className="ic shape" />Shape</button>
          <button type="button" onClick={() => addFromSheet("background")} title="Background"><i className="ic bg" />Background</button>
        </nav>
        <div className="tc-stage" ref={wrapRef} onPointerDown={() => setSelected(null)}>
          <div className="tc-paper" style={{ width: CW * zoom, height: CH * zoom }}>
            <svg
              ref={svgRef}
              viewBox={`0 0 ${CW} ${CH}`}
              width={CW * zoom}
              height={CH * zoom}
              onPointerMove={onMove}
              onPointerUp={() => {
                if (drag && drag.before !== design) {
                  setPast((h) => [...h.slice(-60), drag.before]);
                  setFuture([]);
                }
                setDrag(null);
              }}
              data-testid="tc-canvas"
            >
              <defs>
                <filter id="tc-shadow" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="24" stdDeviation="30" floodOpacity="0.25" />
                </filter>
                {design.layers.filter((l) => l.gradient.on).map((l) => (
                  <linearGradient key={l.id} id={`g-${l.id}`} gradientTransform={`rotate(${l.gradient.angle} .5 .5)`}>
                    <stop offset="0" stopColor={l.fill} />
                    <stop offset="1" stopColor={l.gradient.to} />
                  </linearGradient>
                ))}
              </defs>
              <rect width={CW} height={CH} fill={design.canvas.background} />
              {design.layers.map((l) => {
                if (!l.visible) return null;
                const cx = l.x + l.w / 2;
                const cy = l.y + l.h / 2;
                const tf = `rotate(${l.rotation} ${cx} ${cy}) translate(${cx} ${cy}) scale(${l.flip_x ? -1 : 1} ${l.flip_y ? -1 : 1}) translate(${-cx} ${-cy})`;
                const common = {
                  opacity: l.opacity,
                  style: { mixBlendMode: l.blend, cursor: l.locked ? "default" : "move" } as React.CSSProperties,
                  filter: l.shadow ? "url(#tc-shadow)" : undefined,
                  onPointerDown: (e: React.PointerEvent) => startDrag(e, l, "move"),
                };
                if (l.type === "text") {
                  const anchor = l.align === "center" ? "middle" : l.align === "right" ? "end" : "start";
                  const tx = l.align === "center" ? cx : l.align === "right" ? l.x + l.w : l.x;
                  return (
                    <g key={l.id} transform={tf} {...common}>
                      <rect x={l.x} y={l.y} width={l.w} height={l.h} fill="transparent" />
                      <text x={tx} y={l.y + l.font_size} fill={l.color} fontFamily={l.font_family} fontSize={l.font_size} fontWeight={l.font_weight} letterSpacing={l.letter_spacing} textAnchor={anchor}>{l.text}</text>
                    </g>
                  );
                }
                const r = shapeRadius(l);
                return (
                  <g key={l.id} transform={tf} {...common}>
                    {l.shape === "ellipse"
                      ? <ellipse cx={cx} cy={cy} rx={l.w / 2} ry={l.h / 2} fill={paintFor(l)} stroke={l.stroke_width ? l.stroke : "none"} strokeWidth={l.stroke_width} />
                      : <rect x={l.x} y={l.y} width={l.w} height={l.h} rx={r} ry={r} fill={paintFor(l)} stroke={l.stroke_width ? l.stroke : "none"} strokeWidth={l.stroke_width} />}
                  </g>
                );
              })}
              {guides ? (
                <g pointerEvents="none">
                  <line x1={CW / 2} y1={0} x2={CW / 2} y2={CH} stroke="#3E6E9E" strokeWidth={hpx} strokeDasharray={`${6 * hpx} ${4 * hpx}`} />
                  <rect x={design.canvas.bleed} y={design.canvas.bleed} width={CW - 2 * design.canvas.bleed} height={CH - 2 * design.canvas.bleed} fill="none" stroke="#B4412F" strokeWidth={hpx} />
                  <rect x={design.canvas.safe} y={design.canvas.safe} width={CW - 2 * design.canvas.safe} height={CH - 2 * design.canvas.safe} fill="none" stroke="#2F7D5B" strokeWidth={hpx} strokeDasharray={`${3 * hpx} ${3 * hpx}`} />
                </g>
              ) : null}
              {layer && layer.visible ? (
                <g pointerEvents="all">
                  <rect x={layer.x} y={layer.y} width={layer.w} height={layer.h} fill="none" stroke="#1F1E1C" strokeWidth={1.5 * hpx} transform={`rotate(${layer.rotation} ${layer.x + layer.w / 2} ${layer.y + layer.h / 2})`} pointerEvents="none" />
                  {!layer.locked ? (
                    <rect x={layer.x + layer.w - 5 * hpx} y={layer.y + layer.h - 5 * hpx} width={10 * hpx} height={10 * hpx} fill="#fff" stroke="#1F1E1C" strokeWidth={1.5 * hpx} style={{ cursor: "nwse-resize" }} onPointerDown={(e) => startDrag(e, layer, "resize")} />
                  ) : null}
                </g>
              ) : null}
            </svg>
          </div>
        </div>
        <aside className="tc-side">
          <div className="tc-sheet-h"><b>Layers &amp; properties</b><button type="button" onClick={() => setMsheet("")}>Done</button></div>
          <section className="tc-panel" data-testid="tc-layers">
            <h3>Layers <small>{design.layers.length} · {slotCount} slots</small></h3>
            <ul className="tc-layers">
              {[...design.layers].reverse().map((l) => (
                <li key={l.id} className={l.id === selected ? "on" : ""} onClick={() => setSelected(l.id)}>
                  <button type="button" className="mini" title={l.visible ? "Hide" : "Show"} onClick={(e) => { e.stopPropagation(); update(l.id, { visible: !l.visible }); }}>{l.visible ? "●" : "○"}</button>
                  <span className={"kind " + l.type}>{l.type === "slot" ? "▢" : l.type === "text" ? "T" : l.type === "background" ? "▦" : "◆"}</span>
                  <input value={l.name} onChange={(e) => setDesign((d) => ({ ...d, layers: d.layers.map((x) => (x.id === l.id ? { ...x, name: e.target.value } : x)) }))} onClick={(e) => e.stopPropagation()} aria-label="Layer name" />
                  <button type="button" className="mini" title={l.locked ? "Unlock" : "Lock"} onClick={(e) => { e.stopPropagation(); update(l.id, { locked: !l.locked }); }}>{l.locked ? "🔒" : "🔓"}</button>
                </li>
              ))}
              {design.layers.length === 0 ? <li className="empty">Add a slot, text or shape.</li> : null}
            </ul>
            {layer ? (
              <div className="tc-row">
                <button type="button" className="c-btn sm ghost" onClick={() => move(layer.id, 1)} title="Bring forward">↑</button>
                <button type="button" className="c-btn sm ghost" onClick={() => move(layer.id, -1)} title="Send backward">↓</button>
                <button type="button" className="c-btn sm ghost" onClick={() => duplicate(layer.id)}>Duplicate</button>
                <button type="button" className="c-btn sm ghost" onClick={() => remove(layer.id)}>Delete</button>
              </div>
            ) : null}
          </section>
          {layer ? (
            <section className="tc-panel" data-testid="tc-inspector">
              <h3>{layer.type === "slot" ? "Slot" : layer.type === "text" ? "Text" : layer.type === "background" ? "Background" : "Shape"}</h3>
              <div className="tc-grid4">
                <Num label="X" value={layer.x} onChange={(v) => update(layer.id, { x: v })} />
                <Num label="Y" value={layer.y} onChange={(v) => update(layer.id, { y: v })} />
                <Num label="W" value={layer.w} onChange={(v) => update(layer.id, { w: Math.max(10, v) })} />
                <Num label="H" value={layer.h} onChange={(v) => update(layer.id, { h: Math.max(10, v) })} />
                <Num label="Rot°" value={layer.rotation} onChange={(v) => update(layer.id, { rotation: v })} />
                <Num label="Opacity" value={Math.round(layer.opacity * 100)} onChange={(v) => update(layer.id, { opacity: clamp(v, 0, 100) / 100 })} />
                <label className="tc-num" style={{ gridColumn: "span 2" }}>
                  <span>Blend</span>
                  <select value={layer.blend} onChange={(e) => update(layer.id, { blend: e.target.value as Layer["blend"] })}>
                    {BLENDS.map((b) => <option key={b}>{b}</option>)}
                  </select>
                </label>
              </div>
              <div className="tc-row">
                <button type="button" className="c-btn sm ghost" title="Align left" onClick={() => align("left")}>⇤</button>
                <button type="button" className="c-btn sm ghost" title="Centre horizontally" onClick={() => align("hcenter")}>↔</button>
                <button type="button" className="c-btn sm ghost" title="Align right" onClick={() => align("right")}>⇥</button>
                <button type="button" className="c-btn sm ghost" title="Align top" onClick={() => align("top")}>⤒</button>
                <button type="button" className="c-btn sm ghost" title="Centre vertically" onClick={() => align("vcenter")}>↕</button>
                <button type="button" className="c-btn sm ghost" title="Align bottom" onClick={() => align("bottom")}>⤓</button>
                <button type="button" className="c-btn sm ghost" title="Flip horizontal" onClick={() => update(layer.id, { flip_x: !layer.flip_x })}>Flip H</button>
                <button type="button" className="c-btn sm ghost" title="Flip vertical" onClick={() => update(layer.id, { flip_y: !layer.flip_y })}>Flip V</button>
                <button type="button" className="c-btn sm ghost" title="Distribute slots horizontally" onClick={() => distribute("x")}>Dist H</button>
                <button type="button" className="c-btn sm ghost" title="Distribute slots vertically" onClick={() => distribute("y")}>Dist V</button>
              </div>
              {layer.type !== "text" ? (
                <>
                  {layer.type !== "background" ? (
                    <div className="tc-row">
                      {(["rect", "rounded", "pill", "ellipse"] as SlotShape[]).map((s) => (
                        <button key={s} type="button" className={"c-chip" + (layer.shape === s ? " on" : "")} onClick={() => update(layer.id, { shape: s })}>{s}</button>
                      ))}
                    </div>
                  ) : null}
                  <div className="tc-grid4">
                    {layer.shape === "rounded" ? <Num label="Radius" value={layer.radius} onChange={(v) => update(layer.id, { radius: Math.max(0, v) })} /> : null}
                    <Num label="Stroke" value={layer.stroke_width} onChange={(v) => update(layer.id, { stroke_width: Math.max(0, v) })} />
                    <label className="tc-num"><span>Stroke</span><input type="color" value={layer.stroke} onChange={(e) => update(layer.id, { stroke: e.target.value })} /></label>
                    <label className="tc-num"><span>Shadow</span><input type="checkbox" checked={layer.shadow} onChange={(e) => update(layer.id, { shadow: e.target.checked })} /></label>
                  </div>
                  {layer.type !== "slot" ? (
                    <div className="tc-grid4">
                      <label className="tc-num"><span>Fill</span><input type="color" value={layer.fill} onChange={(e) => update(layer.id, { fill: e.target.value })} /></label>
                      <label className="tc-num"><span>Gradient</span><input type="checkbox" checked={layer.gradient.on} onChange={(e) => update(layer.id, { gradient: { ...layer.gradient, on: e.target.checked } })} /></label>
                      {layer.gradient.on ? <label className="tc-num"><span>To</span><input type="color" value={layer.gradient.to} onChange={(e) => update(layer.id, { gradient: { ...layer.gradient, to: e.target.value } })} /></label> : null}
                      {layer.gradient.on ? <Num label="Angle" value={layer.gradient.angle} onChange={(v) => update(layer.id, { gradient: { ...layer.gradient, angle: v } })} /> : null}
                    </div>
                  ) : null}
                </>
              ) : (
                <div className="tc-grid4">
                  <label className="tc-num" style={{ gridColumn: "span 4" }}><span>Text</span><input value={layer.text} onChange={(e) => update(layer.id, { text: e.target.value })} /></label>
                  <label className="tc-num" style={{ gridColumn: "span 2" }}>
                    <span>Font</span>
                    <select value={layer.font_family} onChange={(e) => update(layer.id, { font_family: e.target.value })}>{FONTS.map((f) => <option key={f}>{f}</option>)}</select>
                  </label>
                  <Num label="Size" value={layer.font_size} onChange={(v) => update(layer.id, { font_size: Math.max(8, v) })} />
                  <label className="tc-num"><span>Weight</span>
                    <select value={layer.font_weight} onChange={(e) => update(layer.id, { font_weight: Number(e.target.value) })}>{[300, 400, 500, 600, 700].map((w) => <option key={w} value={w}>{w}</option>)}</select>
                  </label>
                  <label className="tc-num"><span>Colour</span><input type="color" value={layer.color} onChange={(e) => update(layer.id, { color: e.target.value })} /></label>
                  <Num label="Spacing" value={layer.letter_spacing} onChange={(v) => update(layer.id, { letter_spacing: v })} />
                  <label className="tc-num" style={{ gridColumn: "span 2" }}><span>Align</span>
                    <select value={layer.align} onChange={(e) => update(layer.id, { align: e.target.value as Layer["align"] })}><option>left</option><option>center</option><option>right</option></select>
                  </label>
                </div>
              )}
              {layer.type === "slot" ? (
                <div className="tc-slotinfo" data-testid="tc-slot-info">
                  <h4>Slot info</h4>
                  <label className="tc-num wide"><span>Placing</span><input value={layer.slot_info.placing} placeholder="couple (half body)" onChange={(e) => update(layer.id, { slot_info: { ...layer.slot_info, placing: e.target.value } })} /></label>
                  <label className="tc-num wide"><span>Rule</span><input value={layer.slot_info.rule} placeholder="bride+groom(2)" onChange={(e) => update(layer.id, { slot_info: { ...layer.slot_info, rule: e.target.value } })} /></label>
                  <label className="tc-num wide"><span>Edit</span>
                    <select value={layer.slot_info.edit} onChange={(e) => update(layer.id, { slot_info: { ...layer.slot_info, edit: e.target.value } })}><option>natural</option><option>warm tone</option><option>b&amp;w</option></select>
                  </label>
                </div>
              ) : null}
            </section>
          ) : (
            <section className="tc-panel">
              <h3>Spread</h3>
              <div className="tc-grid4">
                <label className="tc-num" style={{ gridColumn: "span 2" }}><span>Paper</span><input type="color" value={design.canvas.background} onChange={(e) => commit((d) => ({ ...d, canvas: { ...d.canvas, background: e.target.value } }))} /></label>
                <Num label="Grid px" value={grid} onChange={(v) => setGrid(Math.max(10, v))} />
                <Num label="Bleed px" value={design.canvas.bleed} onChange={(v) => commit((d) => ({ ...d, canvas: { ...d.canvas, bleed: Math.max(0, v) } }))} />
              </div>
              <h4 className="tc-sub">Event categories</h4>
              <div className="c-chips">
                {option.categories.map((c) => (
                  <button key={c} type="button" className={"c-chip" + (categories.includes(c) ? " on" : "")} onClick={() => setCategories((l) => (l.includes(c) ? l.filter((x) => x !== c) : [...l, c]))}>{categoryLabel(c)}</button>
                ))}
              </div>
              <p className="tc-hint">{CW} × {CH} px · 300 dpi · centre fold, bleed and safe area shown as guides.</p>
            </section>
          )}
          {notice ? <div className="c-note" style={{ margin: 12 }}>{notice}</div> : null}
        </aside>
      </div>
      {notice ? <div className="c-toast tc-mtoast" role="status">{notice}</div> : null}
      <nav className="tc-mbar" aria-label="Creator tools">
        <button type="button" className={msheet === "add" ? "on" : ""} onClick={() => setMsheet((m) => (m === "add" ? "" : "add"))} aria-pressed={msheet === "add"}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="3" y="3" width="18" height="18" rx="4" /><path d="M12 8v8M8 12h8" /></svg>Add
        </button>
        <button type="button" className={msheet === "layers" ? "on" : ""} onClick={() => setMsheet((m) => (m === "layers" ? "" : "layers"))} aria-pressed={msheet === "layers"}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="m12 3 9 5-9 5-9-5z" /><path d="m3 13 9 5 9-5" /></svg>Layers
        </button>
        <button type="button" onClick={undo} disabled={!past.length}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></svg>Undo
        </button>
        <button type="button" onClick={redo} disabled={!future.length}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m15 14 5-5-5-5" /><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" /></svg>Redo
        </button>
        <button type="button" className="save" disabled={busy} onClick={() => void save()}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5 10 17l9-10" /></svg>{busy ? "Saving" : "Save"}
        </button>
      </nav>
    </div>
  );
}

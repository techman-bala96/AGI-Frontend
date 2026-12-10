"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { me, mediaUrl, renderPreview, saveAlbumEdits } from "@/lib/api";
import {
  History,
  addHeal,
  applyNotes,
  cssFilter,
  defaultBackground,
  defaultFrame,
  defaultPhoto,
  exportAdjustments,
  photoOps,
  type FrameEdit,
  type PhotoEdit,
  type ReviewDoc,
  type TextLayer,
} from "@/lib/review/editModel";
import { CROWN_MIN, briefOf, crownClearance, roleName, slotChapter, slotState, slotTitle, whyNotPlaced } from "@/lib/review/slotInfo";
import { SHOT_CHOICES, canEditSlotBrief, shotLabel, type SlotBriefEdit } from "@/lib/slotBrief";
import { maskClip, useDesignImage, type SlotMask } from "@/lib/designArt";
import { SlotHighlight } from "@/components/thoranam/SlotHighlight";

type SlotIn = {
  id: number;
  slot_id_in_layout: string;
  x_pct?: number;
  y_pct?: number;
  width_pct?: number;
  height_pct?: number;
  z_index?: number;
  preview_url?: string;
  image_id?: number | null;
  status?: string;
  rotation?: number;
  crop_data?: { x?: number; y?: number; width?: number; height?: number; crop_region?: number[] } | null;
  edit_params?: Record<string, unknown> | null;
  instructions?: Record<string, unknown> | null;
};

export type TrayPhoto = {
  id: number;
  preview_url?: string;
  filename?: string;
  width?: number | null;
  height?: number | null;
  technical_metadata?: { face_boxes?: number[][]; reasons?: string[] } | null;
};

const TOOLS = [
  ["move", "Move", "V"],
  ["tone", "Light", "L"],
  ["color", "Colour", "C"],
  ["fix", "Retouch", "J"],
  ["ground", "Paper", "G"],
] as const;
type ToolId = (typeof TOOLS)[number][0];

const PANELS = [
  ["adjust", "Adjust"],
  ["photos", "Photos"],
  ["layers", "Layers"],
  ["history", "History"],
] as const;
type PanelId = (typeof PANELS)[number][0];

const TOOL_LABEL: Record<ToolId, string> = {
  move: "Move photo",
  tone: "Light",
  color: "Colour",
  fix: "Retouch",
  ground: "Paper",
};

/** The library places each photo with an exact window (normalised x, y, w, h) that keeps every head
 *  whole. Show that window, not a centre crop of the whole photograph. */
function cropStyle(crop: SlotIn["crop_data"]): React.CSSProperties {
  const region = (crop as { crop_region?: number[] } | null | undefined)?.crop_region;
  if (!Array.isArray(region) || region.length < 4 || !(region[2] > 0) || !(region[3] > 0)) return {};
  const [x, y, w, h] = region.map(Number);
  return {
    position: "absolute",
    maxWidth: "none",
    objectFit: "fill",
    width: `${100 / w}%`,
    height: `${100 / h}%`,
    left: `${(-100 * x) / w}%`,
    top: `${(-100 * y) / h}%`,
  };
}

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
    });
    const brief = briefOf(slot.instructions);
    notes[id] = saved.notes || String(brief.edit_notes || "");
  }
  return { photos, frames, background: defaultBackground(), texts: [], notes };
}

function Icon({ name }: { name: string }) {
  const p = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const paths: Record<string, React.ReactNode> = {
    move: <path {...p} d="M12 3v18M3 12h18M8 7l4-4 4 4M8 17l4 4 4-4M7 8l-4 4 4 4M17 8l4 4-4 4" />,
    tone: <g {...p}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5" /></g>,
    color: <g {...p}><path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z" /></g>,
    fix: <g {...p}><path d="M4 20l7-7M14 4l6 6-7 7-6-6z" /><path d="M9 9l6 6" /></g>,
    frame: <g {...p}><rect x="4" y="5" width="16" height="14" rx="1.5" /><path d="M4 9h16M9 19V9" /></g>,
    ground: <g {...p}><path d="M3 7l9-4 9 4-9 4z" /><path d="M3 12l9 4 9-4M3 17l9 4 9-4" /></g>,
    undo: <path {...p} d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />,
    redo: <path {...p} d="M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3" />,
    minus: <path {...p} d="M5 12h14" />,
    plus: <path {...p} d="M12 5v14M5 12h14" />,
    fit: <path {...p} d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
    guides: <g {...p}><path d="M8 3v18M16 3v18M3 8h18M3 16h18" strokeDasharray="2 2" /></g>,
    snap: <g {...p}><path d="M6 4v8a6 6 0 0 0 12 0V4" /><path d="M6 8h3M15 8h3" /></g>,
    warn: <g {...p}><path d="M12 3l10 18H2z" /><path d="M12 10v5M12 18v.5" /></g>,
  };
  return <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">{paths[name]}</svg>;
}


function briefToEdit(slot?: SlotIn | null): SlotBriefEdit {
  const brief = briefOf(slot?.instructions);
  const saved = ((slot?.edit_params as Record<string, unknown> | null)?.slot_brief || {}) as Partial<SlotBriefEdit>;
  return {
    shot_type: saved.shot_type || brief.shot_type || brief.scene_type || "photo",
    requirement: (saved.requirement || brief.requirement || "optional").toLowerCase() === "required" ? "required" : "optional",
    must_include_roles: saved.must_include_roles || brief.must_include_roles || [],
    notes: saved.notes || "",
  };
}

function briefsFromSlots(slots: SlotIn[]): Record<string, SlotBriefEdit> {
  const out: Record<string, SlotBriefEdit> = {};
  for (const slot of slots) out[String(slot.id)] = briefToEdit(slot);
  return out;
}

export function ReviewStudio({
  albumId,
  slots,
  sheets,
  sheetIndex = 0,
  onPickSheet,
  onSave,
  images = [],
  onPlace,
  sheetSize = "15x28",
  designUrl,
  overlayUrl,
}: {
  albumId?: number;
  slots: SlotIn[];
  sheets?: Array<{ id: number; slots: SlotIn[] }>;
  sheetIndex?: number;
  onPickSheet?: (index: number) => void;
  onSave: (slotId: number, body: { edit_params: Record<string, unknown>; crop_data: { x: number; y: number; width: number; height: number }; rotation: number }) => void;
  images?: TrayPhoto[];
  onPlace?: (slotId: number, imageId: number) => Promise<void> | void;
  sheetSize?: string;
  /** The template's own artwork for this spread. Photo areas keep their PSD outline. */
  designUrl?: string | null;
  /** PSD text and ornaments that sit above the photos, drawn over them. */
  overlayUrl?: string | null;
}) {
  const design = useDesignImage(designUrl);
  const overlay = useDesignImage(design ? overlayUrl : null);
  // On the PSD design nothing is outlined until the user hovers or picks a photo area.
  const [picked, setPicked] = useState(false);
  const history = useRef<History | null>(null);
  const [doc, setDoc] = useState<ReviewDoc>(() => docFromSlots(slots));
  const [tool, setTool] = useState<ToolId>("tone");
  const [panel, setPanel] = useState<PanelId>("adjust");
  const [active, setActive] = useState(String(slots[0]?.id || ""));
  const [selected, setSelected] = useState<string[]>(active ? [active] : []);
  const [zoom, setZoom] = useState(1);
  const [before, setBefore] = useState(false);
  const [showGuides, setShowGuides] = useState(true);
  const [snapOn, setSnapOn] = useState(true);
  const [guide, setGuide] = useState<{ x: number | null; y: number | null }>({ x: null, y: null });
  const [proxy, setProxy] = useState<Record<string, string>>({});
  const [proxyFile, setProxyFile] = useState<Record<string, File>>({});
  const [pixelSize, setPixelSize] = useState<Record<string, { width: number; height: number }>>({});
  const [rendered, setRendered] = useState<Record<string, string>>({});
  const [labels, setLabels] = useState<string[]>(["Opened from auto-fill"]);
  const [position, setPosition] = useState(0);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [brush, setBrush] = useState<"heal" | "clone" | "spot">("spot");
  const [placing, setPlacing] = useState<number | null>(null);
  const [fit, setFit] = useState({ w: 0, h: 0 });
  const histogram = useRef<HTMLCanvasElement | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const saveTimer = useRef<number | null>(null);
  const [role, setRole] = useState("");
  const [briefs, setBriefs] = useState<Record<string, SlotBriefEdit>>(() => briefsFromSlots(slots));
  const briefsRef = useRef(briefs);
  briefsRef.current = briefs;
  const canEdit = canEditSlotBrief(role);

  useEffect(() => {
    void me().then((u) => setRole(u.role || "")).catch(() => setRole(""));
  }, []);

  const [sheetH, sheetW] = (sheetSize || "15x28").split("x").map(Number);
  const spreadW = sheetW || 28;
  const spreadH = sheetH || 15;
  const aspect = spreadW / spreadH;

  const slotKey = slots.map((slot) => `${slot.id}:${slot.preview_url || ""}`).join(",");
  useEffect(() => {
    const start = docFromSlots(slots);
    history.current = new History(start);
    setDoc(start);
    setBriefs(briefsFromSlots(slots));
    setLabels(["Opened from auto-fill"]);
    setPosition(0);
    if (slots[0]) {
      setActive(String(slots[0].id));
      setSelected([String(slots[0].id)]);
    }
    // The sheet identity is the slot ids. A new array from the parent must not wipe an edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slotKey]);

  // Fit the spread to the canvas: as large as the width and the height both allow.
  useLayoutEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const measure = () => {
      const narrow = window.matchMedia("(max-width: 800px)").matches;
      const pad = narrow ? 40 : 76;
      const w = Math.max(160, el.clientWidth - pad);
      // On a phone the canvas grows with the spread, so only the width limits it.
      const h = narrow ? Infinity : Math.max(100, el.clientHeight - pad);
      const width = Math.min(w, h * aspect);
      setFit({ w: Math.round(width), h: Math.round(width / aspect) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [aspect]);

  function record(next: ReviewDoc, label: string) {
    history.current?.push(next);
    setLabels((current) => [...current.slice(0, (history.current?.position ?? 1)), label].slice(-40));
    setPosition(history.current?.position ?? 0);
  }

  function commit(next: ReviewDoc, label = TOOL_LABEL[tool]) {
    record(next, label);
    setDoc(next);
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    setSaveState("saving");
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
        slot_brief: briefsRef.current[id],
      },
      crop_data: { x: photo.x, y: photo.y, width: 100 / (photo.scale || 100), height: 100 / (photo.scale || 100) },
      rotation: photo.rotate,
    });
    setSaveState("saved");
  }

  function travel(next: ReviewDoc | undefined) {
    if (!next) return;
    setDoc(next);
    setPosition(history.current?.position ?? 0);
    persist(next, active);
  }

  function patchBrief(partial: Partial<SlotBriefEdit>) {
    if (!canEdit || !active) return;
    const next = { ...(briefs[active] || briefToEdit(activeSlot)), ...partial };
    const all = { ...briefs, [active]: next };
    setBriefs(all);
    briefsRef.current = all;
    setSaveState("saving");
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => persist(doc, active), 350);
  }

  function patchPhoto(partial: Partial<PhotoEdit>, label?: string) {
    const photo = { ...(doc.photos[active] || defaultPhoto()), ...partial };
    commit({ ...doc, photos: { ...doc.photos, [active]: photo } }, label);
  }

  function patchFrame(partial: Partial<FrameEdit>, label = "Window") {
    // Window place and size belong to the template and cannot be edited here.
    const { x, y, w, h, z, ...safe } = partial;
    void x; void y; void w; void h; void z;
    if (!Object.keys(safe).length) return;
    const frame = doc.frames[active];
    if (!frame || frame.locked) return;
    commit({ ...doc, frames: { ...doc.frames, [active]: { ...frame, ...safe } } }, label);
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT");
      const meta = event.metaKey || event.ctrlKey;
      if (meta && event.key.toLowerCase() === "z") {
        event.preventDefault();
        travel(event.shiftKey ? history.current?.redo() : history.current?.undo());
        return;
      }
      if (typing) return;
      if (event.key === "0" && meta) { event.preventDefault(); setZoom(1); }
      if (event.key === "\\") setBefore((value) => !value);
      const hit = TOOLS.find(([, , key]) => key.toLowerCase() === event.key.toLowerCase());
      if (hit && !meta) setTool(hit[0]);
      // Arrow keys used to nudge window geometry; that is locked to the template.
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const ordered = useMemo(() => Object.entries(doc.frames).sort((a, b) => a[1].z - b[1].z), [doc.frames]);
  const photo = doc.photos[active] || defaultPhoto();
  const frame = doc.frames[active];
  const shown = before ? defaultPhoto() : photo;
  const ops = photoOps(shown, pixelSize[active]);
  const activeSlot = slots.find((slot) => String(slot.id) === active);
  const activeBrief = briefOf(activeSlot?.instructions);
  const activeEdit = briefs[active] || briefToEdit(activeSlot);
  const windowNo = (() => {
    const visual = Object.entries(doc.frames).sort((a, b) => a[1].y - b[1].y || a[1].x - b[1].x);
    const ix = visual.findIndex(([id]) => id === active);
    return ix >= 0 ? ix + 1 : 1;
  })();
  const windowNos = (() => {
    const visual = Object.entries(doc.frames).sort((a, b) => a[1].y - b[1].y || a[1].x - b[1].x);
    const map: Record<string, number> = {};
    visual.forEach(([id], i) => { map[id] = i + 1; });
    return map;
  })();
  const imageById = useMemo(() => new Map(images.map((img) => [img.id, img])), [images]);
  const usedIds = useMemo(() => new Set((sheets || [{ id: 0, slots }]).flatMap((s) => s.slots.map((x) => x.image_id).filter(Boolean) as number[])), [sheets, slots]);

  function clearanceFor(slot: SlotIn | undefined, look: PhotoEdit, item: FrameEdit | undefined) {
    if (!slot?.image_id || !item) return null;
    const slotAspect = (item.w * spreadW) / Math.max(0.01, item.h * spreadH);
    return crownClearance(imageById.get(slot.image_id), slotAspect, look);
  }
  const activeClearance = clearanceFor(activeSlot, photo, frame);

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
    if (!canvas) return;
    const plot = canvas.getContext("2d");
    if (!plot) return;
    plot.clearRect(0, 0, canvas.width, canvas.height);
    if (!image) return;
    const picture = new Image();
    picture.onload = () => {
      const sample = document.createElement("canvas");
      sample.width = 64;
      sample.height = 64;
      const context = sample.getContext("2d");
      if (!context) return;
      context.drawImage(picture, 0, 0, 64, 64);
      const data = context.getImageData(0, 0, 64, 64).data;
      const channels = [new Array(48).fill(0), new Array(48).fill(0), new Array(48).fill(0)];
      for (let i = 0; i < data.length; i += 4) {
        for (let c = 0; c < 3; c += 1) channels[c][Math.min(47, Math.floor((data[i + c] / 255) * 48))] += 1;
      }
      const peak = Math.max(...channels.flat(), 1);
      plot.clearRect(0, 0, canvas.width, canvas.height);
      plot.globalCompositeOperation = "screen";
      ["rgba(226,70,47,.75)", "rgba(93,187,142,.75)", "rgba(127,182,232,.75)"].forEach((color, c) => {
        plot.fillStyle = color;
        plot.beginPath();
        plot.moveTo(0, canvas.height);
        channels[c].forEach((count, index) => {
          plot.lineTo((index / 47) * canvas.width, canvas.height - (count / peak) * (canvas.height - 4));
        });
        plot.lineTo(canvas.width, canvas.height);
        plot.closePath();
        plot.fill();
      });
      plot.globalCompositeOperation = "source-over";
    };
    picture.src = rendered[active] || image;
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, albumId, before, proxyFile, JSON.stringify(ops)]);

  function onSheetPointer(event: React.PointerEvent<HTMLButtonElement>) {
    if (!frame || frame.locked || event.button !== 0) return;
    const bounds = (event.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
    const startX = event.clientX;
    const startY = event.clientY;
    const photoOrigin = { ...photo };
    let moved = false;
    function move(ev: PointerEvent) {
      const dx = ((ev.clientX - startX) / bounds.width) * 100;
      const dy = ((ev.clientY - startY) / bounds.height) * 100;
      if (Math.abs(dx) + Math.abs(dy) > 0.2) moved = true;
      if (tool === "move") {
        setDoc((current) => ({
          ...current,
          photos: { ...current.photos, [active]: { ...photoOrigin, x: photoOrigin.x + dx * 1.2, y: photoOrigin.y + dy * 1.2 } },
        }));
      }
    }
    function up() {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      setGuide({ x: null, y: null });
      if (!moved) return;
      setDoc((current) => {
        record(current, "Reposition photo");
        persist(current, active);
        return current;
      });
    }
    if (tool === "move") {
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
    }
  }

  function slider(label: string, key: keyof PhotoEdit, min: number, max: number, step = 0.01, neutral?: number) {
    const value = Number(photo[key]);
    const base = neutral ?? Number(defaultPhoto()[key]);
    const pct = ((value - min) / (max - min)) * 100;
    const basePct = ((base - min) / (max - min)) * 100;
    const shownValue = Math.abs(max - min) <= 4 ? (value - base).toFixed(2) : String(Math.round(value - base));
    return (
      <label className="rs-slider" onDoubleClick={() => patchPhoto({ [key]: base } as Partial<PhotoEdit>, `Reset ${label.toLowerCase()}`)}>
        <span className="rs-slider-head"><span>{label}</span><b className={value !== base ? "on" : ""}>{value === base ? "0" : Number(shownValue) > 0 ? `+${shownValue}` : shownValue}</b></span>
        <input
          aria-label={label}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          style={{ ["--a" as string]: `${Math.min(pct, basePct)}%`, ["--b" as string]: `${Math.max(pct, basePct)}%` }}
          onChange={(e) => setDoc({ ...doc, photos: { ...doc.photos, [active]: { ...photo, [key]: Number(e.target.value) } } })}
          onPointerUp={(e) => patchPhoto({ [key]: Number((e.target as HTMLInputElement).value) } as Partial<PhotoEdit>, label)}
          onKeyUp={(e) => patchPhoto({ [key]: Number((e.target as HTMLInputElement).value) } as Partial<PhotoEdit>, label)}
        />
      </label>
    );
  }

  const film = sheets?.length ? sheets : [{ id: 0, slots }];
  const filledHere = slots.filter((slot) => slot.preview_url).length;
  const state = activeSlot ? slotState(activeSlot) : "empty";
  const ticksX = Array.from({ length: spreadW + 1 }, (_, i) => i);
  const ticksY = Array.from({ length: spreadH + 1 }, (_, i) => i);
  const width = Math.round(fit.w * zoom);
  const height = Math.round(fit.h * zoom);

  return (
    <div className="rs" data-testid="review-studio">
      <div className="rs-top" role="toolbar" aria-label="Editor tools">
        <div className="rs-tools">
          {TOOLS.map(([id, label, key]) => (
            <button key={id} type="button" className={tool === id ? "on" : ""} data-testid={`tool-${id}`} title={`${label} (${key})`} onClick={() => { setTool(id); setPanel("adjust"); }}>
              <Icon name={id} /><span>{label}</span>
            </button>
          ))}
        </div>
        <span className="rs-sep" />
        <div className="rs-hist">
          <button type="button" data-testid="tool-undo" title="Undo (Ctrl Z)" aria-label="Undo" disabled={position === 0} onClick={() => travel(history.current?.undo())}><Icon name="undo" /></button>
          <button type="button" data-testid="tool-redo" title="Redo (Ctrl Shift Z)" aria-label="Redo" disabled={position >= labels.length - 1} onClick={() => travel(history.current?.redo())}><Icon name="redo" /></button>
        </div>
        <div className="rs-seg" role="group" aria-label="Compare">
          <button type="button" data-testid="tool-before" className={before ? "on" : ""} onClick={() => setBefore(true)}>Before</button>
          <button type="button" className={!before ? "on" : ""} onClick={() => setBefore(false)}>After</button>
        </div>
        <span className={`rs-save ${saveState}`} data-testid="save-state">
          <i />{saveState === "saving" ? "Saving" : saveState === "saved" ? "Saved" : `${filledHere} of ${slots.length} windows filled`}
        </span>
      </div>

      <aside className="rs-film" aria-label="Spreads">
        <p className="rs-label">Spreads <b>{film.length}</b></p>
        <div className="rs-film-list">
          {film.map((sheet, index) => {
            const filled = sheet.slots.filter((slot) => slot.preview_url).length;
            return (
              <button key={sheet.id || index} type="button" className={`rs-page ${index === sheetIndex ? "on" : ""}`} onClick={() => onPickSheet?.(index)} aria-label={`Spread ${index + 1}`}>
                <span className="rs-mini" style={{ aspectRatio: `${spreadW}/${spreadH}` }}>
                  {sheet.slots.map((slot) => (
                    <span key={slot.id} className={slot.preview_url ? "f" : "e"} style={{ left: `${slot.x_pct || 0}%`, top: `${slot.y_pct || 0}%`, width: `${slot.width_pct || 0}%`, height: `${slot.height_pct || 0}%` }}>
                      {slot.preview_url ? <img src={proxy[String(slot.id)] || mediaUrl(slot.preview_url)} alt="" /> : null}
                    </span>
                  ))}
                  <b />
                </span>
                <em>{String(index + 1).padStart(2, "0")}<small className={filled === sheet.slots.length ? "ok" : filled ? "part" : "none"}>{filled}/{sheet.slots.length}</small></em>
              </button>
            );
          })}
        </div>
      </aside>

      <div className="rs-stage">
        <div className="rs-canvas" ref={canvasRef} data-testid="review-stage" onWheel={(event) => {
          if (!(event.ctrlKey || event.metaKey)) return;
          event.preventDefault();
          setZoom((value) => Math.min(4, Math.max(0.25, +(value * (event.deltaY < 0 ? 1.1 : 0.9)).toFixed(3))));
        }}>
          <div className="rs-board" style={{ width, height }}>
            <div className="rs-ruler x" aria-hidden="true">
              {ticksX.map((i) => <span key={i} style={{ left: `${(i / spreadW) * 100}%` }} className={i % 2 === 0 ? "maj" : ""}>{i % 2 === 0 ? <em>{i}</em> : null}</span>)}
              {guide.x != null ? <i style={{ left: `${guide.x}%` }} /> : null}
            </div>
            <div className="rs-ruler y" aria-hidden="true">
              {ticksY.map((i) => <span key={i} style={{ top: `${(i / spreadH) * 100}%` }} className={i % 2 === 0 ? "maj" : ""}>{i % 2 === 0 ? <em>{i}</em> : null}</span>)}
              {guide.y != null ? <i style={{ top: `${guide.y}%` }} /> : null}
            </div>
            <div
              className="rs-spread"
              style={{ background: doc.background.gradient || doc.background.color, opacity: doc.background.opacity }}
            >
              {doc.background.blur ? <div className="rs-ground-blur" style={{ backdropFilter: `blur(${doc.background.blur}px)` }} /> : null}
              {doc.background.texture ? <div className="review-texture" /> : null}
              {design ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="rs-design" data-testid="review-design" src={design} alt="" draggable={false} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "fill", pointerEvents: "none", userSelect: "none" }} />
              ) : null}
              {showGuides ? (
                <div className="rs-guides" aria-hidden="true">
                  <i className="v" style={{ left: "33.333%" }} /><i className="v" style={{ left: "66.667%" }} />
                  <i className="h" style={{ top: "33.333%" }} /><i className="h" style={{ top: "66.667%" }} />
                  <i className="safe" />
                </div>
              ) : null}
              {guide.x != null ? <div className="rs-snapline v" style={{ left: `${guide.x}%` }} /> : null}
              {guide.y != null ? <div className="rs-snapline h" style={{ top: `${guide.y}%` }} /> : null}
              {ordered.map(([id, item]) => {
                const slot = slots.find((s) => String(s.id) === id);
                const image = slot?.preview_url ? rendered[id] || proxy[id] || mediaUrl(slot.preview_url) : "";
                const look = id === active ? shown : before ? defaultPhoto() : doc.photos[id] || defaultPhoto();
                const brief = briefOf(slot?.instructions);
                const st = slot ? slotState(slot) : "empty";
                const clearance = clearanceFor(slot, look, item);
                const mask = design ? (slot?.instructions?.mask as SlotMask) : undefined;
                const clip = mask ? maskClip(mask) : undefined;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`rs-slot ${design ? "art" : ""} ${design && picked && id === active ? "picked" : ""} ${id === active ? "on" : ""} ${selected.includes(id) && id !== active ? "sel" : ""} ${image ? "" : "hole"} tool-${tool}`.replace(/\s+/g, " ").trim()}
                    data-testid="review-slot"
                    aria-label={slot ? slotTitle(slot.slot_id_in_layout, brief) : "Window"}
                    style={{
                      left: `${item.x}%`, top: `${item.y}%`, width: `${item.w}%`, height: `${item.h}%`,
                      zIndex: item.z + 1, opacity: item.opacity, borderRadius: item.radius,
                      border: item.stroke ? `${item.stroke}px solid ${item.strokeColor}` : undefined,
                      boxShadow: item.shadow ? `0 ${item.shadow}px ${item.shadow * 2}px rgba(0,0,0,.45)` : undefined,
                      mixBlendMode: item.blend as React.CSSProperties["mixBlendMode"],
                      transform: `rotate(${item.rotate}deg)`,
                      ...(design ? { clipPath: clip, background: image ? undefined : "transparent" } : {}),
                    }}
                    onPointerDown={id === active ? onSheetPointer : undefined}
                    onClick={(event) => {
                      setPicked(true);
                      const next = event.shiftKey ? Array.from(new Set([...selected, id])) : [id];
                      setSelected(next);
                      if (id !== active) { setActive(id); return; }
                      if (tool !== "fix" || !image) return;
                      const bounds = (event.currentTarget as HTMLButtonElement).getBoundingClientRect();
                      const x = ((event.clientX - bounds.left) / bounds.width) * 100;
                      const y = ((event.clientY - bounds.top) / bounds.height) * 100;
                      patchPhoto(addHeal(photo, { x, y, r: 18, kind: brush }), brush === "spot" ? "Spot heal" : brush === "clone" ? "Clone" : "Heal");
                    }}
                  >
                    {image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={image}
                        alt=""
                        draggable={false}
                        style={{
                          ...cropStyle(slot?.crop_data),
                          filter: rendered[id] && !before ? undefined : cssFilter(look),
                          transform: `translate(${look.x}%, ${look.y}%) scale(${(look.flipX ? -1 : 1) * look.scale / 100}, ${(look.flipY ? -1 : 1) * look.scale / 100}) rotate(${look.rotate}deg)`,
                        }}
                      />
                    ) : (
                      design ? null : (
                        <span className="rs-hole">
                          <b>{String(windowNos[id] || 0).padStart(2, "0")}</b>
                        </span>
                      )
                    )}
                    {look.vignette > 0 ? <i className="review-vignette" style={{ opacity: look.vignette }} /> : null}
                    {look.grain > 0 ? <i className="review-grain" style={{ opacity: Math.min(0.55, look.grain) }} /> : null}
                    {doc.notes[id] ? <em className="rs-badge notes">Treatment</em> : null}
                    {clearance != null && clearance < CROWN_MIN ? <em className={`rs-badge warn ${clearance < 0 ? "cut" : ""}`} data-testid="crown-warning" role="status" title={clearance < 0 ? "This crop cuts the top of a head. Move or scale the photo." : "The crop leaves too little room above the head."}><Icon name="warn" />{clearance < 0 ? "Head cut off" : "Head tight"}</em> : null}
                    {design ? <SlotHighlight mask={mask} className="rs-hl" /> : null}
                    {look.heal.map((dab, index) => (
                      <i key={`${dab.x}-${index}`} className="review-heal" style={{ left: `${dab.x}%`, top: `${dab.y}%`, width: dab.r * 2, height: dab.r * 2 }} />
                    ))}
                  </button>
                );
              })}
              {design ? null : <i className="paper-fold" aria-hidden="true" />}
              {overlay ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="rs-overlay" data-testid="review-overlay" src={overlay} alt="" draggable={false} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "fill", pointerEvents: "none", userSelect: "none", zIndex: 90 }} />
              ) : null}
              {doc.texts.map((text) => (
                <div key={text.id} className="review-text" style={{ left: `${text.x}%`, top: `${text.y}%`, fontSize: text.size }}>{text.text}</div>
              ))}
              {before ? <span className="rs-before-tag">Before</span> : null}
            </div>
          </div>
        </div>
        <div className="rs-bar" aria-label="Canvas">
          <div className="rs-zoom">
            <button type="button" aria-label="Zoom out" onClick={() => setZoom((value) => Math.max(0.25, +(value / 1.2).toFixed(3)))}><Icon name="minus" /></button>
            <button type="button" className="rs-pct" title="Fit (Ctrl 0)" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
            <button type="button" aria-label="Zoom in" onClick={() => setZoom((value) => Math.min(4, +(value * 1.2).toFixed(3)))}><Icon name="plus" /></button>
            <button type="button" className={zoom === 1 ? "on" : ""} title="Fit the spread" onClick={() => setZoom(1)}><Icon name="fit" /><span>Fit</span></button>
          </div>
          <span className="rs-sep" />
          <button type="button" className={`rs-toggle ${showGuides ? "on" : ""}`} onClick={() => setShowGuides((v) => !v)}><Icon name="guides" /><span>Guides</span></button>
          <button type="button" className={`rs-toggle ${snapOn ? "on" : ""}`} onClick={() => setSnapOn((v) => !v)}><Icon name="snap" /><span>Snap</span></button>
          <span className="rs-grow" />
          <span className="rs-spec">{spreadW} × {spreadH} in · 300 dpi · 16-bit</span>
          <span className="rs-spec strong">Spread {String(sheetIndex + 1).padStart(2, "0")} / {String(film.length).padStart(2, "0")}</span>
        </div>
      </div>

      <aside className="rs-inspector" data-testid="review-panel">
        {activeSlot ? (
          <section className="rs-card">
            <div className="rs-card-top">
              <span className="rs-label">{slotChapter(activeBrief, activeSlot.slot_id_in_layout) || "Window"}</span>
              <span className={`rs-state ${state}`}>{state === "placed" ? "Placed" : state === "review" ? "Needs review" : "Empty"}</span>
            </div>
            <h3>{slotTitle(activeSlot.slot_id_in_layout, activeBrief)}</h3>
            <p className="rs-win-kicker">Window {String(windowNo).padStart(2, "0")}</p>
            {canEdit ? (
              <div className="slot-brief-fields" data-testid="slot-brief-edit">
                <label>Shot type
                  <select value={activeEdit.shot_type} onChange={(e) => patchBrief({ shot_type: e.target.value })}>
                    {SHOT_CHOICES.map((s) => <option key={s} value={s}>{shotLabel(s)}</option>)}
                    {SHOT_CHOICES.includes(activeEdit.shot_type as typeof SHOT_CHOICES[number]) ? null : <option value={activeEdit.shot_type}>{shotLabel(activeEdit.shot_type)}</option>}
                  </select>
                </label>
                <fieldset>
                  <legend>This window is</legend>
                  <label><input type="radio" name="slot-req" checked={activeEdit.requirement === "required"} onChange={() => patchBrief({ requirement: "required" })} /> Required</label>
                  <label><input type="radio" name="slot-req" checked={activeEdit.requirement === "optional"} onChange={() => patchBrief({ requirement: "optional" })} /> Optional</label>
                </fieldset>
                <label>People (roles, comma separated)
                  <input value={activeEdit.must_include_roles.join(", ")} onChange={(e) => patchBrief({ must_include_roles: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} placeholder="bride, groom" />
                </label>
                <label>Edit notes (non-destructive)
                  <textarea rows={3} value={activeEdit.notes} onChange={(e) => patchBrief({ notes: e.target.value })} placeholder="Treatment or briefing notes. The layout is not changed." />
                </label>
                <p className="rs-hint">Saved with this album slot. Window size and place cannot be changed.</p>
              </div>
            ) : (
              <div className="slot-brief-fields" data-testid="slot-brief-readonly">
                <div className="rs-people">
                  <span className="rs-pill req">{shotLabel(activeEdit.shot_type)} · {activeEdit.requirement === "required" ? "Required" : "Optional"}</span>
                  {activeEdit.must_include_roles.length ? activeEdit.must_include_roles.map((r) => <span key={r} className="rs-pill">{roleName(r)}</span>) : <span className="rs-pill">Anyone from the event</span>}
                </div>
                {activeEdit.notes ? <p className="rs-why">{activeEdit.notes}</p> : <p className="rs-hint">No edit notes yet.</p>}
                <p className="rs-hint">Only an admin or studio owner can change this brief. The window itself cannot be moved or resized.</p>
              </div>
            )}
            {state !== "placed" ? <p className="rs-why">{whyNotPlaced({ ...activeBrief, must_include_roles: activeEdit.must_include_roles })}</p> : null}
            {activeSlot.preview_url ? (
              <p className={`rs-crown ${activeClearance == null ? "" : activeClearance < CROWN_MIN ? "bad" : "ok"}`}>
                <Icon name="warn" />
                {activeClearance == null
                  ? "Head room is not measured for this photo yet."
                  : activeClearance < CROWN_MIN
                    ? "The crop cuts too close to the head. Move the photo down or zoom out."
                    : "Head room above every face is clear."}
              </p>
            ) : null}
          </section>
        ) : null}

        <div className="rs-tabs" role="tablist">
          {PANELS.map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={panel === id} className={panel === id ? "on" : ""} onClick={() => setPanel(id)}>{label}</button>
          ))}
        </div>

        {panel === "adjust" && tool === "move" ? (
          <section>
            <h4>Photo in window</h4>
            {slider("Horizontal", "x", -40, 40, 1)}
            {slider("Vertical", "y", -40, 40, 1)}
            {slider("Scale", "scale", 50, 180, 1)}
            {slider("Straighten", "rotate", -45, 45, 0.5)}
            <div className="rs-picks">
              <button type="button" data-testid="flip-x" className={photo.flipX ? "on" : ""} onClick={() => patchPhoto({ flipX: !photo.flipX }, "Flip horizontal")}>Flip horizontal</button>
              <button type="button" data-testid="flip-y" className={photo.flipY ? "on" : ""} onClick={() => patchPhoto({ flipY: !photo.flipY }, "Flip vertical")}>Flip vertical</button>
              <button type="button" onClick={() => patchPhoto({ x: 0, y: 0, scale: 100, rotate: 0 }, "Reset position")}>Reset position</button>
            </div>
            <p className="rs-hint">Drag inside the window to reposition the photo.</p>
          </section>
        ) : null}
        {panel === "adjust" && tool === "tone" ? (
          <section>
            <h4>Light</h4>
            <canvas ref={histogram} data-testid="histogram" width={260} height={72} className="rs-histogram" />
            {slider("Exposure", "exposure", -1, 1)}
            {slider("Contrast", "contrast", 0.5, 1.8)}
            {slider("Highlights", "highlights", -1, 1)}
            {slider("Shadows", "shadows", -1, 1)}
            <h4>White balance</h4>
            {slider("Temperature", "temperature", -100, 100, 1)}
            {slider("Tint", "tint", -100, 100, 1)}
            <p className="rs-hint">Double-click a slider to reset it.</p>
          </section>
        ) : null}
        {panel === "adjust" && tool === "color" ? (
          <section>
            <h4>Presence</h4>
            {slider("Vibrance", "vibrance", -1, 1)}
            {slider("Saturation", "saturation", 0, 2)}
            <h4>Tone curve</h4>
            <svg data-testid="curves" viewBox="0 0 100 100" className="rs-curves" preserveAspectRatio="none">
              <path d="M0 75H100M0 50H100M0 25H100M25 0V100M50 0V100M75 0V100" stroke="rgba(243,238,230,.08)" />
              <path d={`M0 ${100 - photo.levelsBlack * 100} Q50 ${100 - photo.curvesMid * 50} 100 ${100 - photo.levelsWhite * 100}`} fill="none" stroke="#F6B93B" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
            </svg>
            {slider("Midtones", "curvesMid", 0.6, 1.6)}
            {slider("Blacks", "levelsBlack", 0, 0.4, 0.01, 0)}
            {slider("Whites", "levelsWhite", 0.6, 1, 0.01, 1)}
            {slider("Gamma", "levelsGamma", 0.6, 1.6)}
            <h4>Colour mix</h4>
            {slider("Hue", "hue", -180, 180, 1)}
            {slider("Colour saturation", "hslSat", 0, 2)}
            {slider("Luminance", "lightness", -0.5, 0.5)}
            <h4>Looks</h4>
            <div className="rs-looks">
              {([
                ["bw", "B&W"],
                ["matte", "Matte"],
                ["grayscale", "Grey"],
                ["sepia", "Sepia"],
                ["duotone", "Duotone"],
                ["warm", "Warm"],
                ["cool", "Cool"],
              ] as const).map(([key, label]) => (
                <button key={key} type="button" data-testid={`look-${key}`} className={photo[key] ? "on" : ""} onClick={() => patchPhoto({ [key]: !photo[key] }, label)}>
                  <span className="sw" style={{ filter: cssFilter({ ...defaultPhoto(), [key]: true }), backgroundImage: proxy[active] ? `url(${proxy[active]})` : undefined }} />
                  {label}
                </button>
              ))}
            </div>
            {slider("Grain", "grain", 0, 1)}
            {slider("Vignette", "vignette", 0, 1)}
          </section>
        ) : null}
        {panel === "adjust" && tool === "fix" ? (
          <section>
            <h4>Retouch brush</h4>
            <div className="rs-seg wide">
              {(["spot", "heal", "clone"] as const).map((mode) => (
                <button key={mode} type="button" data-testid={`brush-${mode}`} className={brush === mode ? "on" : ""} onClick={() => setBrush(mode)}>{mode === "spot" ? "Spot heal" : mode === "heal" ? "Heal" : "Clone"}</button>
              ))}
            </div>
            <p className="rs-hint">Click on the photo to place a {brush === "spot" ? "spot heal" : brush}. {photo.heal.length ? `${photo.heal.length} on this photo.` : ""}</p>
            <h4>Detail</h4>
            {slider("Sharpen", "sharpen", 0, 1)}
            {slider("Noise reduction", "denoise", 0, 1)}
            {slider("Soften", "blur", 0, 8, 0.1)}
            <div className="rs-picks">
              <button type="button" data-testid="spot-heal" onClick={() => patchPhoto({ heal: photo.heal.slice(0, -1) }, "Remove last dab")} disabled={!photo.heal.length}>Remove last dab</button>
              <button type="button" data-testid="reset-photo" onClick={() => patchPhoto(defaultPhoto(), "Reset photo")}>Reset photo</button>
            </div>
          </section>
        ) : null}
        {panel === "adjust" && tool === "ground" ? (
          <section>
            <h4>Paper</h4>
            <div className="rs-swatches">
              {["#F3EEE6", "#FFFFFF", "#E7DFD4", "#1B1714", "#2A211C", "#5A1E17"].map((color) => (
                <button key={color} type="button" aria-label={`Paper ${color}`} className={doc.background.color === color && !doc.background.gradient ? "on" : ""} style={{ background: color }} onClick={() => commit({ ...doc, background: { ...doc.background, color, gradient: "" } }, "Paper colour")} />
              ))}
              <label className="rs-color" aria-label="Custom paper colour"><input type="color" value={doc.background.color} onChange={(e) => commit({ ...doc, background: { ...doc.background, color: e.target.value, gradient: "" } }, "Paper colour")} /></label>
            </div>
            <div className="rs-picks">
              <button type="button" data-testid="gradient" className={doc.background.gradient ? "on" : ""} onClick={() => commit({ ...doc, background: { ...doc.background, gradient: doc.background.gradient ? "" : "linear-gradient(135deg,#F3EEE6,#E2D3BE)" } }, "Paper gradient")}>Soft gradient</button>
              <button type="button" data-testid="texture" className={doc.background.texture ? "on" : ""} onClick={() => commit({ ...doc, background: { ...doc.background, texture: !doc.background.texture } }, "Paper texture")}>Linen texture</button>
            </div>
            <label className="rs-slider"><span className="rs-slider-head"><span>Opacity</span><b>{doc.background.opacity.toFixed(2)}</b></span><input aria-label="Background opacity" type="range" min={0.3} max={1} step={0.05} value={doc.background.opacity} style={{ ["--a" as string]: "0%", ["--b" as string]: `${((doc.background.opacity - 0.3) / 0.7) * 100}%` }} onChange={(e) => commit({ ...doc, background: { ...doc.background, opacity: Number(e.target.value) } }, "Paper opacity")} /></label>
          </section>
        ) : null}

        {panel === "photos" ? (
          <section>
            <h4>Place a photo in “{activeSlot ? slotTitle(activeSlot.slot_id_in_layout, activeBrief) : "this window"}”</h4>
            {images.length === 0 ? (
              <div className="rs-empty"><b>No photos yet</b><span>Upload the shoot on the Album photos step. They appear here to place by hand.</span></div>
            ) : (
              <div className="rs-tray" data-testid="photo-tray">
                {images.map((img) => (
                  <button key={img.id} type="button" className={`${activeSlot?.image_id === img.id ? "on" : ""} ${usedIds.has(img.id) ? "used" : ""}`} disabled={!onPlace || placing != null} onClick={async () => {
                    if (!activeSlot || !onPlace) return;
                    setPlacing(img.id);
                    try { await onPlace(activeSlot.id, img.id); record(doc, "Place photo"); } finally { setPlacing(null); }
                  }} title={img.filename}>
                    {img.preview_url ? <img src={mediaUrl(img.preview_url)} alt={img.filename || ""} loading="lazy" /> : null}
                    {usedIds.has(img.id) ? <em>In album</em> : null}
                    {placing === img.id ? <span className="rs-spin" /> : null}
                  </button>
                ))}
              </div>
            )}
          </section>
        ) : null}

        {panel === "layers" ? (
          <section>
            <h4>Layers</h4>
            <div className="rs-layers">
              {[...ordered].reverse().map(([id, item]) => {
                const slot = slots.find((s) => String(s.id) === id);
                const st = slot ? slotState(slot) : "empty";
                return (
                  <button key={id} type="button" className={id === active ? "on" : ""} onClick={() => { setActive(id); setSelected([id]); }}>
                    <span className="th">{slot?.preview_url ? <img src={proxy[id] || mediaUrl(slot.preview_url)} alt="" /> : null}</span>
                    <span className="nm">{slot ? slotTitle(slot.slot_id_in_layout, briefOf(slot.instructions)) : "Window"}<small>{st === "placed" ? "Photo" : "Empty window"}{item.locked ? " · Locked" : ""}</small></span>
                    <span className={`dot ${st}`} />
                  </button>
                );
              })}
              <button type="button" className="paper"><span className="th" style={{ background: doc.background.gradient || doc.background.color }} /><span className="nm">Paper<small>Background</small></span></button>
            </div>
            <div className="rs-picks">
              <button type="button" data-testid="add-text" onClick={() => {
                const text: TextLayer = { id: `t-${doc.texts.length + 1}`, text: "Caption", x: 8, y: 8, size: 18 };
                commit({ ...doc, texts: [...doc.texts, text] }, "Add caption");
              }}>Add caption</button>
            </div>
            <h4>Treatment notes</h4>
            <textarea
              aria-label="Treatment notes"
              className="rs-notes"
              placeholder="For example: matte B&W, warm tint"
              value={doc.notes[active] || ""}
              onChange={(e) => setDoc({ ...doc, notes: { ...doc.notes, [active]: e.target.value } })}
            />
            <div className="rs-picks">
              <button type="button" data-testid="apply-notes" disabled={!doc.notes[active]} onClick={() => patchPhoto(applyNotes(photo, doc.notes[active] || ""), "Apply treatment")}>Apply treatment</button>
              <button type="button" data-testid="revert-notes" onClick={() => patchPhoto(defaultPhoto(), "Revert treatment")}>Revert</button>
            </div>
            <p className="rs-hint">Treatment is applied on top of the photo and can always be reverted. The original file is never changed.</p>
          </section>
        ) : null}

        {panel === "history" ? (
          <section>
            <h4>History</h4>
            <ol className="rs-history" data-testid="history-list">
              {labels.map((label, index) => (
                <li key={`${label}-${index}`}>
                  <button type="button" className={index === position ? "on" : index > position ? "ahead" : ""} onClick={() => travel(history.current?.jump(index))}>
                    <span>{String(index).padStart(2, "0")}</span>{label}
                  </button>
                </li>
              ))}
            </ol>
            <p className="rs-hint">Click a step to go back to it. Ctrl Z and Ctrl Shift Z also work.</p>
          </section>
        ) : null}
      </aside>
    </div>
  );
}

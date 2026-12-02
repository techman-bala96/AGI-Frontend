"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BrandMarkIcon, BRAND_NAME } from "@/components/browse/BrandMark";
import {
  IconBrush,
  IconClone,
  IconCrop,
  IconEraser,
  IconEye,
  IconHand,
  IconHeal,
  IconLasso,
  IconLock,
  IconMarquee,
  IconMove,
  IconText,
  IconTransform,
  IconZoom,
} from "@/components/editor/tool-icons";
import {
  DEFAULT_TONE,
  BLEND_MODES,
  toneToCssFilter,
  type BlendMode,
  type CropData,
  type EditParams,
  type HealStroke,
} from "@/lib/edit-params";

export type StudioMode = "photo" | "template";

type ToolId =
  | "move"
  | "marquee"
  | "lasso"
  | "crop"
  | "transform"
  | "brush"
  | "eraser"
  | "heal"
  | "clone"
  | "text"
  | "hand"
  | "zoom";

type LayerRow = {
  id: string;
  name: string;
  kind: "Background" | "Photo" | "Adjustment" | "Overlay" | "Type" | "Frame" | "Decor";
  visible: boolean;
  locked: boolean;
  opacity: number;
  blend: BlendMode;
  thumb?: string;
};

type HistoryRow = { id: string; label: string };

type ToneState = Required<typeof DEFAULT_TONE>;

type TemplateSlot = {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
};

const AGI_NAV = [
  { href: "/dashboard", label: "Studio" },
  { href: "/config", label: "Events" },
  { href: "/templates", label: "Looks" },
  { href: "/templates", label: "Gambits" },
  { href: "/faces", label: "Faces" },
  { href: "/editor", label: "Editors", active: true },
  { href: "/dashboard", label: "Export" },
];

const ATU_NAV = [
  { href: "/", label: "Studio" },
  { href: "/templates", label: "Templates" },
  { href: "/templates", label: "Looks" },
  { href: "/templates", label: "Editors", active: true },
  { href: "/", label: "Export" },
];

const PHOTO_TOOLS: { id: ToolId; tip: string; Icon: typeof IconMove }[] = [
  { id: "move", tip: "Move (V)", Icon: IconMove },
  { id: "crop", tip: "Crop (C)", Icon: IconCrop },
  { id: "marquee", tip: "Marquee (M)", Icon: IconMarquee },
  { id: "lasso", tip: "Lasso (L)", Icon: IconLasso },
  { id: "transform", tip: "Free Transform (Ctrl+T)", Icon: IconTransform },
  { id: "brush", tip: "Brush (B)", Icon: IconBrush },
  { id: "heal", tip: "Spot Heal (J)", Icon: IconHeal },
  { id: "clone", tip: "Clone Stamp (S)", Icon: IconClone },
  { id: "eraser", tip: "Eraser (E)", Icon: IconEraser },
  { id: "text", tip: "Type (T)", Icon: IconText },
  { id: "hand", tip: "Hand (H)", Icon: IconHand },
  { id: "zoom", tip: "Zoom (Z)", Icon: IconZoom },
];

const TEMPLATE_TOOLS: { id: ToolId; tip: string; Icon: typeof IconMove }[] = [
  { id: "move", tip: "Move (V)", Icon: IconMove },
  { id: "marquee", tip: "Select (M)", Icon: IconMarquee },
  { id: "hand", tip: "Hand (H)", Icon: IconHand },
  { id: "text", tip: "Type (T)", Icon: IconText },
  { id: "transform", tip: "Transform (Ctrl+T)", Icon: IconTransform },
  { id: "crop", tip: "Crop guides (C)", Icon: IconCrop },
  { id: "lasso", tip: "Lasso (L)", Icon: IconLasso },
  { id: "zoom", tip: "Zoom (Z)", Icon: IconZoom },
];

const DEMO_WEDDING =
  "data:image/svg+xml," +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="900">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#2a1a12"/>
      <stop offset="45%" stop-color="#5a3a28"/>
      <stop offset="100%" stop-color="#1a1210"/>
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#g)"/>
  <ellipse cx="520" cy="420" rx="180" ry="240" fill="#c9897a" opacity="0.55"/>
  <ellipse cx="780" cy="400" rx="160" ry="230" fill="#8b6914" opacity="0.45"/>
  <circle cx="520" cy="300" r="70" fill="#f4efe6" opacity="0.35"/>
  <circle cx="780" cy="290" r="65" fill="#f4efe6" opacity="0.3"/>
  <text x="50%" y="88%" text-anchor="middle" fill="#f4efe6" font-family="Georgia, serif" font-size="36" opacity="0.85">Wedding portrait</text>
</svg>`);

function seedPhotoLayers(imageUrl?: string): LayerRow[] {
  return [
    { id: "bg", name: "Background", kind: "Background", visible: true, locked: true, opacity: 100, blend: "normal", thumb: imageUrl },
    { id: "photo", name: "Photo", kind: "Photo", visible: true, locked: false, opacity: 100, blend: "normal", thumb: imageUrl },
    { id: "curves", name: "Curves", kind: "Adjustment", visible: true, locked: false, opacity: 100, blend: "normal" },
    { id: "title", name: "Album Generation", kind: "Type", visible: true, locked: false, opacity: 100, blend: "normal" },
  ];
}

function seedTemplateLayers(): LayerRow[] {
  return [
    { id: "foil", name: "Foil Overlay", kind: "Decor", visible: true, locked: false, opacity: 72, blend: "soft-light" },
    { id: "bride", name: "Rectangle Frame Bride", kind: "Frame", visible: true, locked: false, opacity: 100, blend: "normal" },
    { id: "groom", name: "Rectangle Frame Groom", kind: "Frame", visible: true, locked: false, opacity: 100, blend: "normal" },
    { id: "family", name: "Rectangle Frame Family", kind: "Frame", visible: true, locked: false, opacity: 100, blend: "normal" },
    { id: "bg", name: "Background", kind: "Background", visible: true, locked: true, opacity: 100, blend: "normal" },
  ];
}

const DEFAULT_SLOTS: TemplateSlot[] = [
  { id: "bride", name: "Bride", x: 4, y: 10, w: 28, h: 78 },
  { id: "groom", name: "Groom", x: 36, y: 10, w: 28, h: 78 },
  { id: "family", name: "Family", x: 68, y: 10, w: 28, h: 78 },
];

export type PremiumSavePayload = {
  edit_params: EditParams;
  crop_data: CropData;
  rotation: number;
  filter_data: EditParams;
  previewDataUrl?: string;
};

export function PremiumEditorStudio({
  mode,
  title,
  imageUrl,
  albumId,
  initialEdit,
  initialCrop,
  initialRotation = 0,
  onClose,
  onSave,
  embedded = false,
  product = "agi",
  initialSlots,
}: {
  mode: StudioMode;
  title?: string;
  imageUrl?: string;
  albumId?: string | null;
  initialEdit?: EditParams | null;
  initialCrop?: CropData | null;
  initialRotation?: number;
  onClose?: () => void;
  onSave?: (payload: PremiumSavePayload) => void | Promise<void>;
  embedded?: boolean;
  product?: "agi" | "atu";
  initialSlots?: TemplateSlot[];
}) {
  const tools = mode === "photo" ? PHOTO_TOOLS : TEMPLATE_TOOLS;
  const NAV = product === "atu" ? ATU_NAV : AGI_NAV;
  const [tool, setTool] = useState<ToolId>(mode === "photo" ? "brush" : "move");
  const [panel, setPanel] = useState<"layers" | "adjust" | "history" | "props">("layers");
  const [layers, setLayers] = useState<LayerRow[]>(() =>
    mode === "photo" ? seedPhotoLayers(imageUrl || DEMO_WEDDING) : seedTemplateLayers()
  );
  const [activeLayerId, setActiveLayerId] = useState(mode === "photo" ? "photo" : "bride");
  const [tone, setTone] = useState<ToneState>({ ...DEFAULT_TONE, ...(initialEdit as ToneState) });
  const [crop, setCrop] = useState<CropData>(
    initialCrop || { x: 8, y: 8, width: 84, height: 84, straighten: 0 }
  );
  const [rotation, setRotation] = useState(initialRotation);
  const [zoom, setZoom] = useState(100);
  const [brushSize, setBrushSize] = useState(28);
  const [healStrokes, setHealStrokes] = useState<HealStroke[]>([]);
  const [cloneSource, setCloneSource] = useState<{ x: number; y: number } | null>(null);
  const [maskStrokes, setMaskStrokes] = useState<Array<{ id: string; points: { x: number; y: number }[]; erase?: boolean; r: number }>>([]);
  const [history, setHistory] = useState<HistoryRow[]>([
    { id: "h0", label: mode === "photo" ? "Open document" : "Create Spread" },
    { id: "h1", label: mode === "photo" ? "Place Photo" : "Add Guides" },
    { id: "h2", label: mode === "photo" ? "Add Curves" : "Place Slots" },
  ]);
  const [historyIndex, setHistoryIndex] = useState(2);
  const [slots, setSlots] = useState<TemplateSlot[]>(initialSlots?.length ? initialSlots : DEFAULT_SLOTS);
  const [activeSlotId, setActiveSlotId] = useState("bride");
  const [showTransform, setShowTransform] = useState(true);
  const [saving, setSaving] = useState(false);
  const [textDraft, setTextDraft] = useState("Album Generation");
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const painting = useRef(false);
  const points = useRef<{ x: number; y: number }[]>([]);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [imgReady, setImgReady] = useState(false);
  const src = imageUrl || DEMO_WEDDING;

  useEffect(() => {
    if (mode !== "photo") return;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      imgRef.current = img;
      setImgReady(true);
    };
    img.onerror = () => setImgReady(true);
    img.src = src;
  }, [mode, src]);

  const pushHistory = useCallback((label: string) => {
    setHistory((h) => {
      const next = [...h.slice(0, historyIndex + 1), { id: `h-${Date.now()}`, label }].slice(-50);
      setHistoryIndex(next.length - 1);
      return next;
    });
  }, [historyIndex]);

  const activeLayer = layers.find((l) => l.id === activeLayerId) || layers[0];
  const cssFilter = useMemo(() => toneToCssFilter(tone), [tone]);

  const contextActions =
    mode === "photo"
      ? (["Crop", "Move", "Brush", "Heal", "Clone"] as const)
      : (["Align", "Distribute", "Fit"] as const);

  const pct = (e: React.PointerEvent, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 };
  };

  const onStageDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = stageRef.current;
    if (!el) return;
    const p = pct(e, el);
    if (tool === "heal") {
      const stroke: HealStroke = { id: `heal-${Date.now()}`, x: p.x, y: p.y, radius: brushSize };
      setHealStrokes((s) => [...s, stroke]);
      pushHistory("Spot heal");
      return;
    }
    if (tool === "clone") {
      if (e.altKey || !cloneSource) {
        setCloneSource(p);
        pushHistory("Set clone source");
        return;
      }
      setHealStrokes((s) => [
        ...s,
        { id: `clone-${Date.now()}`, x: p.x, y: p.y, radius: brushSize },
      ]);
      pushHistory("Clone stamp");
      return;
    }
    if (tool === "brush" || tool === "eraser") {
      painting.current = true;
      points.current = [p];
      el.setPointerCapture(e.pointerId);
    }
    if (tool === "move" && mode === "template") {
      // pick nearest slot
      const hit = slots.find(
        (s) => p.x >= s.x && p.x <= s.x + s.w && p.y >= s.y && p.y <= s.y + s.h
      );
      if (hit) {
        setActiveSlotId(hit.id);
        setActiveLayerId(hit.id);
      }
    }
  };

  const onStageMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = stageRef.current;
    if (!el) return;
    if ((tool === "brush" || tool === "eraser") && painting.current) {
      points.current.push(pct(e, el));
      return;
    }
    if (tool === "hand" && e.buttons === 1) {
      setCrop((c) => ({
        ...c,
        x: Math.max(0, Math.min(40, c.x - e.movementX * 0.05)),
        y: Math.max(0, Math.min(40, c.y - e.movementY * 0.05)),
      }));
    }
    if (tool === "move" && mode === "template" && e.buttons === 1 && activeSlotId) {
      setSlots((prev) =>
        prev.map((s) =>
          s.id === activeSlotId
            ? {
                ...s,
                x: Math.max(0, Math.min(100 - s.w, s.x + e.movementX * 0.08)),
                y: Math.max(0, Math.min(100 - s.h, s.y + e.movementY * 0.08)),
              }
            : s
        )
      );
    }
  };

  const onStageUp = () => {
    if ((tool === "brush" || tool === "eraser") && painting.current && points.current.length > 1) {
      setMaskStrokes((s) => [
        ...s,
        {
          id: `msk-${Date.now()}`,
          points: [...points.current],
          erase: tool === "eraser",
          r: brushSize,
        },
      ]);
      pushHistory(tool === "eraser" ? "Eraser stroke" : "Brush stroke");
    }
    if (tool === "move" && mode === "template") pushHistory("Move slot");
    painting.current = false;
    points.current = [];
  };

  const updateTone = (key: keyof ToneState, value: number) => {
    setTone((t) => ({ ...t, [key]: value }));
    pushHistory(`Adjust ${key}`);
  };

  const updateLayer = (id: string, patch: Partial<LayerRow>, label: string) => {
    setLayers((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
    pushHistory(label);
  };

  const updateActiveLayer = (patch: Partial<LayerRow>, label: string) => {
    updateLayer(activeLayerId, patch, label);
  };

  async function renderPreview(): Promise<string | undefined> {
    const img = imgRef.current;
    const canvas = canvasRef.current;
    if (!img || !canvas) return undefined;
    const w = img.naturalWidth || 1200;
    const h = img.naturalHeight || 900;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;
    ctx.filter = cssFilter;
    ctx.translate(w / 2, h / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const s of healStrokes) {
      const cx = (s.x / 100) * w;
      const cy = (s.y / 100) * h;
      const r = Math.max(4, (s.radius / 100) * Math.min(w, h));
      try {
        const sample = ctx.getImageData(
          Math.max(0, cx - r),
          Math.max(0, cy - r * 1.5),
          Math.min(w, r * 2),
          Math.min(h, r * 2)
        );
        ctx.putImageData(sample, Math.max(0, cx - r), Math.max(0, cy - r));
      } catch {
        /* ignore */
      }
    }
    return canvas.toDataURL("image/jpeg", 0.92);
  }

  async function handleSave() {
    if (!onSave) return;
    setSaving(true);
    try {
      const previewDataUrl = mode === "photo" ? await renderPreview() : undefined;
      await onSave({
        edit_params: {
          ...tone,
          layers: layers.map((l) => ({
            id: l.id,
            name: l.name,
            type: l.kind === "Type" ? "text" : l.kind === "Adjustment" ? "adjust" : l.kind === "Overlay" || l.kind === "Decor" ? "overlay" : "image",
            opacity: l.opacity / 100,
            visible: l.visible,
            locked: l.locked,
            blendMode: l.blend,
          })),
          healStrokes,
          mask: maskStrokes.length
            ? {
                enabled: true,
                feather: 0.35,
                strokes: maskStrokes.map((s) => ({
                  id: s.id,
                  points: s.points,
                  radius: s.r,
                  erase: s.erase,
                })),
              }
            : undefined,
        },
        crop_data: crop,
        rotation,
        filter_data: { ...tone },
        previewDataUrl,
      });
      onClose?.();
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLTextAreaElement) return;
      const map: Record<string, ToolId> = {
        v: "move",
        m: "marquee",
        l: "lasso",
        c: "crop",
        b: "brush",
        e: "eraser",
        j: "heal",
        s: "clone",
        t: "text",
        h: "hand",
        z: "zoom",
      };
      if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "z") {
        ev.preventDefault();
        setHistoryIndex((i) => Math.max(0, i + (ev.shiftKey ? 1 : -1)));
        return;
      }
      if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "t") {
        ev.preventDefault();
        setTool("transform");
        setShowTransform(true);
        return;
      }
      const t = map[ev.key.toLowerCase()];
      if (t && tools.some((x) => x.id === t)) setTool(t);
      if (ev.key === "[") setBrushSize((n) => Math.max(4, n - 4));
      if (ev.key === "]") setBrushSize((n) => Math.min(120, n + 4));
      if (ev.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tools, onClose]);

  const shell = (
    <div
      className={`${embedded ? "min-h-[100dvh]" : "fixed inset-0 z-[70]"} flex flex-col bg-[#0e0e0e] text-[#f4efe6]`}
      style={{ fontFamily: "var(--font-dm-sans), system-ui, sans-serif" }}
    >
      {/* Top nav — matches user target */}
      <header className="relative flex shrink-0 items-center gap-4 border-b border-[#c4a35a]/35 bg-[#121212] px-4 py-2.5">
        <Link href="/" className="flex min-w-0 items-center gap-2.5" aria-label={BRAND_NAME}>
          <span className="relative h-8 w-8 shrink-0 overflow-hidden rounded-sm ring-1 ring-[#c4a35a]/50">
            <BrandMarkIcon size={32} className="h-full w-full" />
          </span>
          <span
            className="hidden truncate text-[15px] font-semibold tracking-tight text-[#c4a35a] sm:inline"
            style={{ fontFamily: "var(--font-syne), Georgia, serif" }}
          >
            {BRAND_NAME}
          </span>
        </Link>
        <nav className="ml-auto flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-white/75 sm:gap-x-5">
          {NAV.map((item) => (
            <Link
              key={item.label}
              href={albumId && item.href.includes("?") ? item.href : item.href}
              className={`transition hover:text-[#c4a35a] ${
                item.active ? "font-semibold text-white underline decoration-[#c4a35a] decoration-2 underline-offset-8" : ""
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="pointer-events-none absolute inset-x-8 -bottom-px flex items-center">
          <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#c4a35a]/70 to-transparent" />
          <span className="mx-2 h-1.5 w-1.5 rotate-45 bg-[#c4a35a]" />
          <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#c4a35a]/70 to-transparent" />
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Left tool rail — gold icons */}
        <aside className="m-2 flex w-11 shrink-0 flex-col items-center gap-1 rounded-sm border border-[#c4a35a]/45 bg-[#161616] py-2 sm:w-12">
          {tools.map(({ id, tip, Icon }) => (
            <button
              key={id}
              type="button"
              title={tip}
              aria-label={tip}
              aria-pressed={tool === id}
              onClick={() => {
                setTool(id);
                if (id === "transform" || id === "crop") setShowTransform(true);
              }}
              className={`flex h-9 w-9 items-center justify-center rounded-sm transition ${
                tool === id
                  ? "bg-[#c4a35a]/15 ring-1 ring-[#c4a35a] text-[#c4a35a]"
                  : "text-white/65 hover:bg-white/5 hover:text-[#c4a35a]"
              }`}
            >
              <Icon active={tool === id} className="h-[18px] w-[18px]" />
            </button>
          ))}
        </aside>

        {/* Canvas column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex shrink-0 items-center gap-4 border-b border-white/10 bg-[#141414] px-4 py-2 text-[12px]">
            {contextActions.map((label) => {
              const map: Record<string, ToolId> = {
                Crop: "crop",
                Move: "move",
                Brush: "brush",
                Heal: "heal",
                Clone: "clone",
              };
              const mapped = map[label];
              const active = mapped ? tool === mapped : false;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    if (mapped) setTool(mapped);
                    if (label === "Align" && mode === "template") {
                      setSlots(DEFAULT_SLOTS);
                      pushHistory("Align slots");
                    }
                    if (label === "Distribute" && mode === "template") {
                      setSlots([
                        { id: "bride", name: "Bride", x: 3, y: 10, w: 30, h: 78 },
                        { id: "groom", name: "Groom", x: 35, y: 10, w: 30, h: 78 },
                        { id: "family", name: "Family", x: 67, y: 10, w: 30, h: 78 },
                      ]);
                      pushHistory("Distribute slots");
                    }
                    if (label === "Fit" && mode === "template") {
                      setZoom(100);
                      pushHistory("Fit canvas");
                    }
                  }}
                  className={`tracking-wide transition ${
                    active ? "font-semibold text-[#c4a35a]" : "text-white/70 hover:text-white"
                  }`}
                >
                  {label}
                </button>
              );
            })}
            <div className="ml-auto flex items-center gap-2 text-white/50">
              <button type="button" className="hover:text-white" onClick={() => setZoom((z) => Math.max(40, z - 10))}>
                −
              </button>
              <span className="tabular-nums text-white/70">{zoom}%</span>
              <button type="button" className="hover:text-white" onClick={() => setZoom((z) => Math.min(300, z + 10))}>
                +
              </button>
              {onClose && (
                <button type="button" onClick={onClose} className="ml-2 rounded px-2 py-1 text-white/60 hover:bg-white/10 hover:text-white">
                  Close
                </button>
              )}
              {onSave && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave()}
                  className="rounded bg-[#c4a35a] px-3 py-1 text-[11px] font-bold text-black disabled:opacity-50"
                >
                  {saving ? "Saving…" : "Save"}
                </button>
              )}
            </div>
          </div>

          <div className="relative min-h-0 flex-1 overflow-auto bg-[#0a0a0a]">
            <div className="flex min-h-full items-center justify-center p-5 sm:p-8">
              <div
                className="relative"
                style={{
                  width: `min(100%, ${Math.round((mode === "template" ? 920 : 760) * (zoom / 100))}px)`,
                }}
              >
                {/* Filmstrip notches */}
                <div className="pointer-events-none absolute -left-3 top-3 bottom-3 flex w-2.5 flex-col justify-between">
                  {Array.from({ length: 9 }).map((_, i) => (
                    <span key={i} className="h-2.5 w-2.5 rounded-[1px] bg-[#c4a35a]/55" />
                  ))}
                </div>
                <div className="pointer-events-none absolute -right-3 top-3 bottom-3 flex w-2.5 flex-col justify-between">
                  {Array.from({ length: 9 }).map((_, i) => (
                    <span key={i} className="h-2.5 w-2.5 rounded-[1px] bg-[#c4a35a]/55" />
                  ))}
                </div>
                <div
                  className="relative rounded-[2px] p-[3px] shadow-[0_0_0_1px_rgba(196,163,90,0.25),0_24px_60px_rgba(0,0,0,0.55)]"
                  style={{
                    background:
                      "linear-gradient(145deg, rgba(212,175,100,0.95), rgba(196,163,90,0.45) 40%, rgba(120,90,40,0.7))",
                  }}
                >
                <div
                  ref={stageRef}
                  className="relative overflow-hidden bg-[#050505]"
                  style={{
                    aspectRatio: mode === "template" ? "16 / 9" : "4 / 3",
                    cursor:
                      tool === "hand"
                        ? "grab"
                        : tool === "brush" || tool === "heal" || tool === "clone" || tool === "eraser"
                          ? "crosshair"
                          : tool === "zoom"
                            ? "zoom-in"
                            : "default",
                  }}
                  onPointerDown={onStageDown}
                  onPointerMove={onStageMove}
                  onPointerUp={onStageUp}
                  onClick={() => {
                    if (tool === "zoom") setZoom((z) => Math.min(300, z + 15));
                  }}
                >
                  {mode === "photo" ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={src}
                        alt=""
                        draggable={false}
                        className="h-full w-full select-none object-cover"
                        style={{
                          filter: cssFilter,
                          opacity: (activeLayer?.opacity ?? 100) / 100,
                          transform: `rotate(${rotation + (crop.straighten || 0)}deg)`,
                          clipPath: `inset(${crop.y}% ${100 - crop.x - crop.width}% ${100 - crop.y - crop.height}% ${crop.x}%)`,
                        }}
                      />
                      {!imgReady && (
                        <p className="absolute inset-0 flex items-center justify-center text-sm text-white/40">Loading…</p>
                      )}
                    </>
                  ) : (
                    <div className="absolute inset-0 bg-[#0b0b0b]">
                      {/* foil wash */}
                      <div
                        className="pointer-events-none absolute inset-0 opacity-40"
                        style={{
                          background:
                            "radial-gradient(ellipse at 30% 20%, rgba(196,163,90,0.22), transparent 55%), radial-gradient(ellipse at 70% 80%, rgba(196,163,90,0.12), transparent 50%)",
                        }}
                      />
                      {imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover opacity-35" />
                      ) : null}
                      {slots.map((slot) => (
                        <button
                          key={slot.id}
                          type="button"
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            setActiveSlotId(slot.id);
                            setActiveLayerId(slot.id);
                          }}
                          className={`absolute flex items-center justify-center border ${
                            activeSlotId === slot.id
                              ? "border-[#2dd4bf] bg-[#2dd4bf]/5 shadow-[inset_0_0_0_1px_rgba(45,212,191,0.35)]"
                              : "border-[#2dd4bf]/45 bg-black/20"
                          }`}
                          style={{
                            left: `${slot.x}%`,
                            top: `${slot.y}%`,
                            width: `${slot.w}%`,
                            height: `${slot.h}%`,
                          }}
                        >
                          <span className="rounded-sm bg-black/45 px-2 py-0.5 text-[12px] font-medium tracking-wide text-white/90">
                            {slot.name}
                          </span>
                        </button>
                      ))}
                      {/* fold gutters */}
                      <div className="pointer-events-none absolute inset-y-[8%] left-[34%] w-px bg-gradient-to-b from-transparent via-white/35 to-transparent" />
                      <div className="pointer-events-none absolute inset-y-[8%] left-[66%] w-px bg-gradient-to-b from-transparent via-white/35 to-transparent" />
                      <div className="pointer-events-none absolute inset-x-[3%] top-[6%] h-px bg-[#c4a35a]/25" />
                      <div className="pointer-events-none absolute inset-x-[3%] bottom-[6%] h-px bg-[#c4a35a]/25" />
                    </div>
                  )}

                  {/* Transform / crop handles */}
                  {(showTransform && (tool === "transform" || tool === "crop" || tool === "move")) && mode === "photo" && (
                    <div
                      className="pointer-events-none absolute border border-white/90"
                      style={{
                        left: `${crop.x}%`,
                        top: `${crop.y}%`,
                        width: `${crop.width}%`,
                        height: `${crop.height}%`,
                      }}
                    >
                      {["tl", "tr", "bl", "br", "tm", "bm", "ml", "mr"].map((c) => (
                        <span
                          key={c}
                          className={`absolute h-2 w-2 bg-white ${
                            c === "tl"
                              ? "-left-1 -top-1"
                              : c === "tr"
                                ? "-right-1 -top-1"
                                : c === "bl"
                                  ? "-bottom-1 -left-1"
                                  : c === "br"
                                    ? "-bottom-1 -right-1"
                                    : c === "tm"
                                      ? "left-1/2 -top-1 -translate-x-1/2"
                                      : c === "bm"
                                        ? "left-1/2 -bottom-1 -translate-x-1/2"
                                        : c === "ml"
                                          ? "top-1/2 -left-1 -translate-y-1/2"
                                          : "top-1/2 -right-1 -translate-y-1/2"
                          }`}
                        />
                      ))}
                      <span className="absolute left-1/2 top-0 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-[#c4a35a]" />
                      <div className="absolute inset-x-0 bottom-[18%] h-px bg-[#a78bfa]/70" />
                    </div>
                  )}

                  {healStrokes.map((s) => (
                    <span
                      key={s.id}
                      className="pointer-events-none absolute rounded-full border border-[#c4a35a]/40 bg-[#c4a35a]/10"
                      style={{
                        left: `${s.x}%`,
                        top: `${s.y}%`,
                        width: s.radius,
                        height: s.radius,
                        transform: "translate(-50%, -50%)",
                      }}
                    />
                  ))}
                  {maskStrokes.map((s) => (
                    <svg key={s.id} className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                      <polyline
                        fill="none"
                        stroke={s.erase ? "rgba(0,0,0,0.4)" : "rgba(196,163,90,0.55)"}
                        strokeWidth={(s.r / 100) * 6}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={s.points.map((p) => `${p.x},${p.y}`).join(" ")}
                      />
                    </svg>
                  ))}
                  {cloneSource && tool === "clone" && (
                    <span
                      className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#c4a35a]"
                      style={{ left: `${cloneSource.x}%`, top: `${cloneSource.y}%` }}
                    />
                  )}
                  {mode === "photo" && textDraft && (
                    <span
                      className="pointer-events-none absolute bottom-8 left-1/2 -translate-x-1/2 text-[22px] font-semibold tracking-wide text-white/90 drop-shadow"
                      style={{ fontFamily: "var(--font-syne), Georgia, serif" }}
                    >
                      {textDraft}
                    </span>
                  )}
                </div>
                </div>
              </div>
            </div>
            <canvas ref={canvasRef} className="hidden" />
          </div>
        </div>

        {/* Right panels */}
        <aside className="m-2 flex w-[240px] shrink-0 flex-col gap-2 overflow-hidden sm:w-[260px]">
          <div className="flex border border-[#c4a35a]/40 bg-[#161616] text-[11px] font-semibold uppercase tracking-wider">
            {(
              [
                ["layers", "Layers"],
                ["adjust", "Adjust"],
                ["history", "History"],
                ["props", "Props"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setPanel(id)}
                className={`flex-1 py-2 ${
                  panel === id ? "bg-[#c4a35a]/15 text-[#c4a35a]" : "text-white/55 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto border border-[#c4a35a]/35 bg-[#141414] p-2.5">
            {panel === "layers" && (
              <div className="space-y-1">
                {[...layers].map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setActiveLayerId(l.id)}
                    className={`flex w-full items-center gap-2 rounded-sm border px-2 py-1.5 text-left ${
                      activeLayerId === l.id
                        ? "border-[#c4a35a]/60 bg-[#c4a35a]/10"
                        : "border-transparent hover:bg-white/5"
                    }`}
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-sm bg-[#0a0a0a] ring-1 ring-white/10">
                      {l.thumb ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={l.thumb} alt="" className="h-full w-full object-cover opacity-80" />
                      ) : (
                        <span className="text-[9px] uppercase text-white/35">{l.kind.slice(0, 3)}</span>
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] font-medium text-white/90">{l.name}</span>
                      <span className="text-[10px] text-white/40">
                        {l.blend} · {l.opacity}%
                      </span>
                    </span>
                    <span className="flex flex-col gap-1 text-white/40">
                      <span
                        role="button"
                        tabIndex={0}
                        aria-label={l.visible ? "Hide layer" : "Show layer"}
                        onClick={(e) => {
                          e.stopPropagation();
                          updateLayer(l.id, { visible: !l.visible }, l.visible ? `Hide ${l.name}` : `Show ${l.name}`);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.stopPropagation();
                            updateLayer(l.id, { visible: !l.visible }, l.visible ? `Hide ${l.name}` : `Show ${l.name}`);
                          }
                        }}
                      >
                        <IconEye className={l.visible ? "opacity-90" : "opacity-30"} />
                      </span>
                      {l.locked ? <IconLock /> : null}
                    </span>
                  </button>
                ))}
                {activeLayer && (
                  <div className="mt-3 space-y-2 border-t border-white/10 pt-3">
                    <label className="block text-[11px] text-white/55">
                      Opacity
                      <div className="mt-1 flex items-center gap-2">
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={activeLayer.opacity}
                          onChange={(e) => updateActiveLayer({ opacity: Number(e.target.value) }, "Opacity")}
                          className="w-full accent-[#c4a35a]"
                        />
                        <span className="w-8 tabular-nums text-white/80">{activeLayer.opacity}</span>
                      </div>
                    </label>
                    <label className="block text-[11px] text-white/55">
                      Blend
                      <select
                        value={activeLayer.blend}
                        onChange={(e) =>
                          updateActiveLayer({ blend: e.target.value as BlendMode }, "Blend mode")
                        }
                        className="mt-1 w-full rounded border border-white/15 bg-[#0a0a0a] px-2 py-1.5 text-[12px] text-white"
                      >
                        {BLEND_MODES.map((b) => (
                          <option key={b.value} value={b.value}>
                            {b.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                )}
              </div>
            )}

            {panel === "adjust" && (
              <div className="space-y-3">
                {(
                  [
                    ["exposure", "Exposure", -100, 100],
                    ["contrast", "Contrast", -100, 100],
                    ["brightness", "Brightness", -100, 100],
                    ["highlights", "Highlights", -100, 100],
                    ["shadows", "Shadows", -100, 100],
                    ["saturation", "Saturation", -100, 100],
                    ["temperature", "Temperature", -100, 100],
                    ["tint", "Tint", -100, 100],
                    ["vignette", "Vignette", 0, 100],
                  ] as const
                ).map(([key, label, min, max]) => (
                  <label key={key} className="block text-[11px]">
                    <span className="mb-1 flex justify-between text-white/60">
                      <span>{label}</span>
                      <span className="tabular-nums text-[#c4a35a]">{tone[key]}</span>
                    </span>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      value={tone[key]}
                      onChange={(e) => updateTone(key, Number(e.target.value))}
                      className="w-full accent-[#c4a35a]"
                    />
                  </label>
                ))}
                {(tool === "brush" || tool === "heal" || tool === "clone" || tool === "eraser") && (
                  <label className="block text-[11px]">
                    <span className="mb-1 flex justify-between text-white/60">
                      <span>Brush size</span>
                      <span className="tabular-nums text-[#c4a35a]">{brushSize}px</span>
                    </span>
                    <input
                      type="range"
                      min={4}
                      max={120}
                      value={brushSize}
                      onChange={(e) => setBrushSize(Number(e.target.value))}
                      className="w-full accent-[#c4a35a]"
                    />
                  </label>
                )}
                {tool === "crop" && (
                  <>
                    <label className="block text-[11px]">
                      <span className="mb-1 flex justify-between text-white/60">
                        <span>Straighten</span>
                        <span className="tabular-nums text-[#c4a35a]">{crop.straighten || 0}°</span>
                      </span>
                      <input
                        type="range"
                        min={-45}
                        max={45}
                        value={crop.straighten || 0}
                        onChange={(e) => {
                          setCrop((c) => ({ ...c, straighten: Number(e.target.value) }));
                          pushHistory("Straighten");
                        }}
                        className="w-full accent-[#c4a35a]"
                      />
                    </label>
                    <button
                      type="button"
                      className="w-full rounded border border-white/15 py-1.5 text-[12px] hover:bg-white/5"
                      onClick={() => {
                        setRotation((r) => (r + 90) % 360);
                        pushHistory("Rotate 90°");
                      }}
                    >
                      Rotate 90°
                    </button>
                  </>
                )}
                {tool === "text" && (
                  <label className="block text-[11px] text-white/60">
                    Caption
                    <input
                      value={textDraft}
                      onChange={(e) => setTextDraft(e.target.value)}
                      className="mt-1 w-full rounded border border-white/15 bg-[#0a0a0a] px-2 py-1.5 text-[12px] text-white"
                    />
                  </label>
                )}
              </div>
            )}

            {panel === "history" && (
              <ul className="space-y-0.5">
                {history.map((h, i) => (
                  <li key={h.id}>
                    <button
                      type="button"
                      onClick={() => setHistoryIndex(i)}
                      className={`w-full rounded px-2 py-1.5 text-left text-[12px] ${
                        i === historyIndex
                          ? "bg-[#c4a35a]/15 font-medium text-[#c4a35a]"
                          : i > historyIndex
                            ? "text-white/25"
                            : "text-white/70 hover:bg-white/5"
                      }`}
                    >
                      {i + 1}. {h.label}
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {panel === "props" && (
              <div className="space-y-3 text-[12px] leading-relaxed text-white/70">
                {mode === "template" ? (
                  <>
                    <p className="text-[#c4a35a]">Slot properties</p>
                    <p>Drag photos into the designated slots to auto-fit.</p>
                    <p>
                      Active: <span className="text-white">{slots.find((s) => s.id === activeSlotId)?.name}</span>
                    </p>
                    <p className="text-white/45">Bleed · safe guides · fold gutters enabled.</p>
                  </>
                ) : (
                  <>
                    <p className="text-[#c4a35a]">Document</p>
                    <p>RGB · 16-bit target · print-safe tone</p>
                    <p>
                      Tool: <span className="text-white">{tools.find((t) => t.id === tool)?.tip}</span>
                    </p>
                    <p className="text-white/45">
                      Shortcuts: V M L C B J S E T H Z · Ctrl/⌘Z undo · [ ] brush size
                    </p>
                  </>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );

  return shell;
}

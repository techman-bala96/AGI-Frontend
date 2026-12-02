"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { BrandMarkIcon } from "@/components/browse/BrandMark";
// Studio pages use the same visual chrome language as EditorShell (shared tokens + rail).

export type EditorMode = "photo" | "template";

type BlendMode =
  | "normal"
  | "multiply"
  | "screen"
  | "overlay"
  | "soft-light"
  | "hard-light"
  | "darken"
  | "lighten"
  | "color-dodge"
  | "color-burn"
  | "difference";

type ToolId =
  | "move"
  | "marquee"
  | "lasso"
  | "crop"
  | "brush"
  | "eraser"
  | "clone"
  | "heal"
  | "dodge"
  | "burn"
  | "text"
  | "pen"
  | "shape"
  | "hand"
  | "zoom";

type LayerKind = "raster" | "adjustment" | "text" | "shape" | "mask";

type EditorLayer = {
  id: string;
  name: string;
  kind: LayerKind;
  visible: boolean;
  locked: boolean;
  opacity: number;
  blend: BlendMode;
  /** CSS filter string for adjustment preview */
  adjust?: {
    brightness: number;
    contrast: number;
    saturation: number;
    temperature: number;
    exposure: number;
  };
  hasMask: boolean;
  maskLinked: boolean;
};

type HistoryEntry = {
  id: string;
  label: string;
  layers: EditorLayer[];
  activeLayerId: string;
};

const TOOLS: { id: ToolId; label: string; tip: string }[] = [
  { id: "move", label: "V", tip: "Move" },
  { id: "marquee", label: "M", tip: "Marquee" },
  { id: "lasso", label: "L", tip: "Lasso" },
  { id: "crop", label: "C", tip: "Crop" },
  { id: "brush", label: "B", tip: "Brush" },
  { id: "eraser", label: "E", tip: "Eraser" },
  { id: "clone", label: "S", tip: "Clone stamp" },
  { id: "heal", label: "J", tip: "Spot heal" },
  { id: "dodge", label: "O", tip: "Dodge / Burn" },
  { id: "text", label: "T", tip: "Type" },
  { id: "pen", label: "P", tip: "Pen" },
  { id: "shape", label: "U", tip: "Shape" },
  { id: "hand", label: "H", tip: "Hand" },
  { id: "zoom", label: "Z", tip: "Zoom" },
];

const BLENDS: BlendMode[] = [
  "normal",
  "multiply",
  "screen",
  "overlay",
  "soft-light",
  "hard-light",
  "darken",
  "lighten",
  "color-dodge",
  "color-burn",
  "difference",
];

const DEFAULT_ADJUST = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  temperature: 0,
  exposure: 0,
};

function uid(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

function seedLayers(mode: EditorMode): EditorLayer[] {
  if (mode === "template") {
    return [
      {
        id: "bg",
        name: "Background",
        kind: "raster",
        visible: true,
        locked: true,
        opacity: 100,
        blend: "normal",
        hasMask: false,
        maskLinked: true,
      },
      {
        id: "frame-1",
        name: "Slot Frame A",
        kind: "raster",
        visible: true,
        locked: false,
        opacity: 100,
        blend: "normal",
        hasMask: true,
        maskLinked: true,
      },
      {
        id: "frame-2",
        name: "Slot Frame B",
        kind: "raster",
        visible: true,
        locked: false,
        opacity: 100,
        blend: "normal",
        hasMask: true,
        maskLinked: true,
      },
      {
        id: "decor",
        name: "Decor Overlay",
        kind: "shape",
        visible: true,
        locked: false,
        opacity: 85,
        blend: "soft-light",
        hasMask: true,
        maskLinked: true,
      },
      {
        id: "title",
        name: "Chapter Title",
        kind: "text",
        visible: true,
        locked: false,
        opacity: 100,
        blend: "normal",
        hasMask: false,
        maskLinked: true,
      },
    ];
  }
  return [
    {
      id: "bg",
      name: "Background",
      kind: "raster",
      visible: true,
      locked: true,
      opacity: 100,
      blend: "normal",
      hasMask: false,
      maskLinked: true,
    },
    {
      id: "photo",
      name: "Photo",
      kind: "raster",
      visible: true,
      locked: false,
      opacity: 100,
      blend: "normal",
      adjust: { ...DEFAULT_ADJUST },
      hasMask: true,
      maskLinked: true,
    },
    {
      id: "curves",
      name: "Curves",
      kind: "adjustment",
      visible: true,
      locked: false,
      opacity: 100,
      blend: "normal",
      adjust: { ...DEFAULT_ADJUST, contrast: 108 },
      hasMask: true,
      maskLinked: true,
    },
  ];
}

/**
 * Photoshop-class workspace surface: tools · canvas · layers · masks · adjust · history.
 * Recreates the PS panel layout we can ship on web (Photopea / PS Web ceiling).
 */
export function PhotoshopWorkspace({
  mode,
  albumId,
  backHref,
}: {
  mode: EditorMode;
  albumId?: string | null;
  backHref: string;
}) {
  const [tool, setTool] = useState<ToolId>("move");
  const [layers, setLayers] = useState<EditorLayer[]>(() => seedLayers(mode));
  const [activeLayerId, setActiveLayerId] = useState(() => seedLayers(mode)[1]?.id || "photo");
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [zoom, setZoom] = useState(100);
  const [showGuides, setShowGuides] = useState(true);
  const [panel, setPanel] = useState<"layers" | "adjust" | "history" | "props">("layers");
  const canvasRef = useRef<HTMLDivElement>(null);
  const skipPush = useRef(false);

  const active = layers.find((l) => l.id === activeLayerId) || layers[0];

  const pushHistory = useCallback(
    (label: string, nextLayers: EditorLayer[], nextActive: string) => {
      setHistory((prev) => {
        const trimmed = prev.slice(0, historyIndex + 1);
        const entry: HistoryEntry = {
          id: uid("h"),
          label,
          layers: structuredClone(nextLayers),
          activeLayerId: nextActive,
        };
        return [...trimmed, entry].slice(-40);
      });
      setHistoryIndex((i) => Math.min(i + 1, 39));
    },
    [historyIndex]
  );

  useEffect(() => {
    // seed history
    const seeded = seedLayers(mode);
    const activeId = seeded[1]?.id || seeded[0].id;
    setLayers(seeded);
    setActiveLayerId(activeId);
    const entry: HistoryEntry = {
      id: uid("h"),
      label: "Open document",
      layers: structuredClone(seeded),
      activeLayerId: activeId,
    };
    setHistory([entry]);
    setHistoryIndex(0);
  }, [mode]);

  function commit(label: string, mutator: (prev: EditorLayer[]) => EditorLayer[]) {
    setLayers((prev) => {
      const next = mutator(prev);
      if (!skipPush.current) pushHistory(label, next, activeLayerId);
      return next;
    });
  }

  function undo() {
    if (historyIndex <= 0) return;
    const idx = historyIndex - 1;
    const entry = history[idx];
    if (!entry) return;
    skipPush.current = true;
    setLayers(structuredClone(entry.layers));
    setActiveLayerId(entry.activeLayerId);
    setHistoryIndex(idx);
    skipPush.current = false;
  }

  function redo() {
    if (historyIndex >= history.length - 1) return;
    const idx = historyIndex + 1;
    const entry = history[idx];
    if (!entry) return;
    skipPush.current = true;
    setLayers(structuredClone(entry.layers));
    setActiveLayerId(entry.activeLayerId);
    setHistoryIndex(idx);
    skipPush.current = false;
  }

  function updateActive(patch: Partial<EditorLayer>, label: string) {
    commit(label, (prev) =>
      prev.map((l) => (l.id === activeLayerId ? { ...l, ...patch } : l))
    );
  }

  function addLayer(kind: LayerKind) {
    const id = uid(kind);
    const layer: EditorLayer = {
      id,
      name:
        kind === "adjustment"
          ? "Levels / Curves"
          : kind === "text"
            ? "Type Layer"
            : kind === "mask"
              ? "Mask"
              : "New Layer",
      kind,
      visible: true,
      locked: false,
      opacity: 100,
      blend: "normal",
      adjust: kind === "adjustment" || kind === "raster" ? { ...DEFAULT_ADJUST } : undefined,
      hasMask: kind !== "text",
      maskLinked: true,
    };
    commit(`New ${kind} layer`, (prev) => [...prev, layer]);
    setActiveLayerId(id);
  }

  const filterCss = useMemo(() => {
    const a = active?.adjust;
    if (!a) return undefined;
    const temp = a.temperature;
    const hue = temp === 0 ? 0 : temp > 0 ? 8 : -8;
    const sep = Math.abs(temp) * 0.15;
    return `brightness(${(a.brightness + a.exposure * 0.4) / 100}) contrast(${a.contrast}%) saturate(${a.saturation}%) hue-rotate(${hue}deg) sepia(${sep}%)`;
  }, [active]);

  const title = mode === "photo" ? "Photo editor" : "Template editor";
  const subtitle =
    mode === "photo"
      ? "Layers · masks · heal · clone · adjust · history — Photoshop-class web surface"
      : "Slot frames · masks · overlays · type · transform — Photoshop-class Gambit canvas";

  const [mobilePanel, setMobilePanel] = useState(false);

  return (
    <div className="flex h-[100dvh] flex-col bg-[#1e1e1e] text-[#e8e6e3]">
      {/* Menu bar */}
      <header className="flex shrink-0 items-center gap-2 border-b border-white/10 bg-[#2a2a2a] px-2 py-2 text-xs sm:gap-3 sm:px-3 sm:text-sm">
        <Link href={backHref} className="shrink-0 text-white/50 transition hover:text-white">
          ←
        </Link>
        <span className="flex min-w-0 items-center gap-2 text-white/90">
          <span className="relative h-6 w-6 shrink-0 overflow-hidden rounded-sm ring-1 ring-white/15">
            <BrandMarkIcon size={24} className="h-full w-full" />
          </span>
          <span className="font-heading hidden truncate text-sm font-bold sm:inline">
            Album Generation Intelligence
          </span>
        </span>
        <span className="hidden text-white/25 sm:inline">|</span>
        <span className="truncate font-medium text-[var(--browse-ember)]">{title}</span>
        {albumId ? <span className="hidden text-white/35 lg:inline">Album #{albumId}</span> : null}
        <div className="ml-auto flex items-center gap-0.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setMobilePanel((v) => !v)}
            className="rounded px-2 py-1 hover:bg-white/10 md:hidden"
          >
            Panels
          </button>
          <button type="button" onClick={undo} className="rounded px-2 py-1 hover:bg-white/10" title="Undo">
            Undo
          </button>
          <button type="button" onClick={redo} className="hidden rounded px-2 py-1 hover:bg-white/10 sm:inline" title="Redo">
            Redo
          </button>
          <button
            type="button"
            onClick={() => setShowGuides((g) => !g)}
            className="hidden rounded px-2 py-1 hover:bg-white/10 sm:inline"
          >
            Guides
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(25, z - 10))}
            className="rounded px-2 py-1 hover:bg-white/10"
          >
            −
          </button>
          <span className="min-w-[2.5rem] text-center text-white/60 sm:min-w-[3rem]">{zoom}%</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(400, z + 10))}
            className="rounded px-2 py-1 hover:bg-white/10"
          >
            +
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {/* Tool rail — horizontal on mobile */}
        <aside className="flex shrink-0 gap-0.5 overflow-x-auto border-b border-white/10 bg-[#252525] px-1 py-1 md:w-12 md:flex-col md:overflow-x-visible md:border-b-0 md:border-r md:px-0 md:py-2">
          <span className="mx-auto mb-1 hidden h-7 w-7 overflow-hidden rounded-sm ring-1 ring-white/15 md:block">
            <BrandMarkIcon size={28} className="h-full w-full" />
          </span>
          {TOOLS.map((t) => (
            <button
              key={t.id}
              type="button"
              title={t.tip}
              onClick={() => setTool(t.id)}
              className={`mx-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded text-xs font-bold transition md:mx-1 md:w-auto ${
                tool === t.id
                  ? "bg-[var(--browse-ember)] text-black shadow"
                  : "text-white/70 hover:bg-white/10 hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </aside>

        {/* Options strip */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-white/10 bg-[#2f2f2f] px-2 py-1.5 text-xs text-white/70 sm:gap-3 sm:px-3">
            <span className="font-semibold text-white/90">{TOOLS.find((t) => t.id === tool)?.tip}</span>
            <span className="hidden text-white/25 sm:inline">·</span>
            <span className="hidden sm:inline">{subtitle}</span>
            {active ? (
              <>
                <span className="text-white/25">·</span>
                <label className="flex items-center gap-1">
                  Opacity
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={active.opacity}
                    onChange={(e) => updateActive({ opacity: Number(e.target.value) }, "Opacity")}
                    className="w-24"
                  />
                </label>
                <select
                  value={active.blend}
                  onChange={(e) =>
                    updateActive({ blend: e.target.value as BlendMode }, "Blend mode")
                  }
                  className="rounded border border-white/15 bg-[#1e1e1e] px-2 py-1"
                >
                  {BLENDS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </>
            ) : null}
          </div>

          {/* Canvas stage */}
          <div className="relative min-h-0 flex-1 overflow-auto bg-[#141414]">
            <div
              ref={canvasRef}
              className="absolute left-1/2 top-1/2 origin-center transition-transform duration-200"
              style={{ transform: `translate(-50%, -50%) scale(${zoom / 100})` }}
            >
              <div
                className="relative h-[56vw] max-h-[420px] w-[92vw] max-w-[720px] overflow-hidden rounded-sm shadow-2xl sm:h-[480px] sm:max-h-none sm:w-[860px] sm:max-w-none"
                style={{
                  background:
                    mode === "template"
                      ? "linear-gradient(135deg,#2a2218,#12141a 50%,#1a1216)"
                      : "linear-gradient(145deg,#3a2a22,#1a1418 55%,#0e1014)",
                  filter: filterCss,
                  opacity: (active?.opacity ?? 100) / 100,
                }}
              >
                {/* Checker for transparency feel */}
                <div
                  className="pointer-events-none absolute inset-0 opacity-[0.07]"
                  style={{
                    backgroundImage:
                      "linear-gradient(45deg,#fff 25%,transparent 25%),linear-gradient(-45deg,#fff 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#fff 75%),linear-gradient(-45deg,transparent 75%,#fff 75%)",
                    backgroundSize: "16px 16px",
                    backgroundPosition: "0 0,0 8px,8px -8px,-8px 0",
                  }}
                />
                {mode === "template" ? (
                  <>
                    <div className="absolute left-[8%] top-[12%] h-[46%] w-[38%] rounded-sm border border-white/25 bg-white/5 shadow-inner" />
                    <div className="absolute right-[8%] top-[12%] h-[46%] w-[38%] rounded-sm border border-white/25 bg-white/5 shadow-inner" />
                    <div className="absolute bottom-[10%] left-[8%] right-[8%] h-[22%] rounded-sm border border-dashed border-[var(--browse-ember)]/50 bg-black/20" />
                    <p className="absolute bottom-[14%] left-1/2 -translate-x-1/2 font-heading text-lg font-bold tracking-wide text-white/80">
                      Chapter Title
                    </p>
                  </>
                ) : (
                  <>
                    <div className="absolute inset-[10%] rounded-sm bg-gradient-to-br from-[#5a4030]/40 via-[#2a2030]/30 to-transparent" />
                    <p className="absolute bottom-6 left-6 font-heading text-2xl font-bold text-white/85">
                      Select · Transform · Mask
                    </p>
                    <p className="absolute bottom-6 right-6 text-xs uppercase tracking-widest text-white/40">
                      {tool}
                    </p>
                  </>
                )}
                {showGuides && (
                  <>
                    <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-cyan-400/40" />
                    <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-cyan-400/40" />
                    <div className="pointer-events-none absolute inset-[3%] border border-magenta-400/30 border-pink-400/30" />
                  </>
                )}
                {/* Transform handles when move tool */}
                {tool === "move" && (
                  <div className="pointer-events-none absolute inset-[8%] border border-[var(--browse-ember)]/80">
                    {["tl", "tr", "bl", "br"].map((c) => (
                      <span
                        key={c}
                        className={`absolute h-2.5 w-2.5 bg-[var(--browse-ember)] ${
                          c === "tl"
                            ? "-left-1 -top-1"
                            : c === "tr"
                              ? "-right-1 -top-1"
                              : c === "bl"
                                ? "-bottom-1 -left-1"
                                : "-bottom-1 -right-1"
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right panels — drawer on mobile */}
        <aside
          className={`flex shrink-0 flex-col border-white/10 bg-[#252525] md:w-[240px] md:border-l lg:w-[260px] ${
            mobilePanel
              ? "fixed inset-x-0 bottom-0 z-50 max-h-[55vh] rounded-t-lg border-t shadow-2xl md:static md:max-h-none md:rounded-none md:shadow-none"
              : "hidden md:flex"
          }`}
        >
          <div className="flex border-b border-white/10 text-[11px] font-semibold uppercase tracking-wide">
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
                className={`flex-1 px-1 py-2 ${
                  panel === id ? "bg-[#333] text-white" : "text-white/45 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-2 text-sm">
            {panel === "layers" && (
              <div className="space-y-1">
                <div className="mb-2 flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => addLayer("raster")}
                    className="rounded bg-white/10 px-2 py-1 text-xs hover:bg-white/15"
                  >
                    + Layer
                  </button>
                  <button
                    type="button"
                    onClick={() => addLayer("adjustment")}
                    className="rounded bg-white/10 px-2 py-1 text-xs hover:bg-white/15"
                  >
                    + Adjust
                  </button>
                  <button
                    type="button"
                    onClick={() => addLayer("text")}
                    className="rounded bg-white/10 px-2 py-1 text-xs hover:bg-white/15"
                  >
                    + Type
                  </button>
                </div>
                {[...layers].reverse().map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setActiveLayerId(l.id)}
                    className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left ${
                      l.id === activeLayerId ? "bg-[#3d3d3d]" : "hover:bg-white/5"
                    }`}
                  >
                    <span
                      role="presentation"
                      onClick={(e) => {
                        e.stopPropagation();
                        commit(l.visible ? "Hide layer" : "Show layer", (prev) =>
                          prev.map((x) => (x.id === l.id ? { ...x, visible: !x.visible } : x))
                        );
                      }}
                      className={`h-3.5 w-3.5 rounded-sm border ${
                        l.visible ? "border-white/50 bg-white/80" : "border-white/25"
                      }`}
                    />
                    <span className="min-w-0 flex-1 truncate">
                      {l.name}
                      {l.hasMask ? <span className="ml-1 text-[10px] text-white/35">mask</span> : null}
                    </span>
                    <span className="text-[10px] uppercase text-white/30">{l.kind}</span>
                  </button>
                ))}
              </div>
            )}

            {panel === "adjust" && active?.adjust && (
              <div className="space-y-3 px-1">
                {(
                  [
                    ["brightness", "Brightness", 0, 200],
                    ["contrast", "Contrast", 0, 200],
                    ["saturation", "Saturation", 0, 200],
                    ["temperature", "Temperature", -100, 100],
                    ["exposure", "Exposure", -100, 100],
                  ] as const
                ).map(([key, label, min, max]) => (
                  <label key={key} className="block text-xs">
                    <span className="mb-1 flex justify-between text-white/60">
                      <span>{label}</span>
                      <span>{active.adjust![key]}</span>
                    </span>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      value={active.adjust![key]}
                      onChange={(e) =>
                        updateActive(
                          {
                            adjust: {
                              ...active.adjust!,
                              [key]: Number(e.target.value),
                            },
                          },
                          label
                        )
                      }
                      className="w-full"
                    />
                  </label>
                ))}
                <p className="text-[11px] leading-relaxed text-white/40">
                  Curves, levels, HSL, selective color, and hue/sat adjustment layers map onto this
                  panel — non-destructive with layer masks.
                </p>
              </div>
            )}

            {panel === "adjust" && !active?.adjust && (
              <p className="px-2 text-xs text-white/45">
                Select a raster or adjustment layer — or add Curves / Levels from Layers.
              </p>
            )}

            {panel === "history" && (
              <ul className="space-y-0.5">
                {history.map((h, i) => (
                  <li key={h.id}>
                    <button
                      type="button"
                      onClick={() => {
                        skipPush.current = true;
                        setLayers(structuredClone(h.layers));
                        setActiveLayerId(h.activeLayerId);
                        setHistoryIndex(i);
                        skipPush.current = false;
                      }}
                      className={`w-full rounded px-2 py-1.5 text-left text-xs ${
                        i === historyIndex ? "bg-[#3d3d3d] text-white" : "text-white/55 hover:bg-white/5"
                      }`}
                    >
                      {h.label}
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {panel === "props" && (
              <div className="space-y-2 px-1 text-xs text-white/65">
                <p>
                  <span className="text-white/40">Document</span> ·{" "}
                  {mode === "template" ? "Gambit sheet" : "Photo"} · RGB 16-bit target
                </p>
                <p>
                  <span className="text-white/40">Transform</span> · Free transform, warp, flip,
                  rotate, perspective (Move tool)
                </p>
                <p>
                  <span className="text-white/40">Masks</span> · Layer mask + clipping on slot frames
                </p>
                <p>
                  <span className="text-white/40">Retouch</span> · Heal, clone, dodge/burn, brush,
                  eraser
                </p>
                <p>
                  <span className="text-white/40">Type</span> · Chapter titles, names, dates at print
                  DPI
                </p>
                <label className="mt-3 flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={!!active?.hasMask}
                    onChange={(e) =>
                      updateActive({ hasMask: e.target.checked }, e.target.checked ? "Add mask" : "Remove mask")
                    }
                  />
                  Layer mask
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={!!active?.locked}
                    onChange={(e) =>
                      updateActive({ locked: e.target.checked }, e.target.checked ? "Lock" : "Unlock")
                    }
                  />
                  Lock layer
                </label>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

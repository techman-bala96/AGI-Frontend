"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DEFAULT_CURVES,
  DEFAULT_TONE,
  ensureBaseLayer,
  toneToCssFilter,
  type BlendMode,
  type CropData,
  type CurvesParams,
  type EditParams,
  type HealStroke,
  type LayerDef,
  type MaskStroke,
} from "@/lib/edit-params";
import {
  matchToolShortcut,
  type EditorToolId,
} from "@/lib/editor-shortcuts";
import { BrandLockup, BrandMark } from "@/components/brand/BrandMark";
import {
  CurvesPanel,
  HistoryPanel,
  LayersPanel,
  PanelButton,
  ShortcutsCheatSheet,
  Slider,
  ToneSliders,
} from "@/components/editor/EditorPanels";

type HistoryEntry = {
  label: string;
  edit: EditParams;
  crop: CropData;
  rotation: number;
};

const PRINT_FONTS = [
  "Syne",
  "DM Sans",
  "Georgia",
  "Playfair Display",
  "Montserrat",
  "Lora",
];

const TOOL_RAIL: { id: EditorToolId; label: string; tip: string }[] = [
  { id: "move", label: "Mv", tip: "Move (V)" },
  { id: "crop", label: "Cr", tip: "Crop (C)" },
  { id: "transform", label: "Tr", tip: "Transform (T)" },
  { id: "brush", label: "Br", tip: "Mask brush (B)" },
  { id: "heal", label: "He", tip: "Spot heal (J)" },
  { id: "clone", label: "Cl", tip: "Clone (S)" },
  { id: "tone", label: "Tn", tip: "Tone (U)" },
  { id: "curves", label: "Cv", tip: "Curves (Y)" },
  { id: "mask", label: "Mk", tip: "Mask (M)" },
  { id: "text", label: "Tx", tip: "Text (I)" },
  { id: "fit", label: "Ft", tip: "Slot fit (F)" },
  { id: "hand", label: "Hn", tip: "Hand (H)" },
  { id: "zoom", label: "Zm", tip: "Zoom (Z)" },
];

export type PhotoEditorSavePayload = {
  edit_params: EditParams;
  crop_data: CropData;
  rotation: number;
  filter_data: EditParams;
  previewDataUrl?: string;
};

export function PhotoEditorModal({
  open,
  title = "Photo editor",
  imageUrl,
  initialEdit,
  initialCrop,
  initialRotation = 0,
  slotFrame,
  mobileLite,
  onClose,
  onSave,
}: {
  open: boolean;
  title?: string;
  imageUrl: string;
  initialEdit?: EditParams | null;
  initialCrop?: CropData | null;
  initialRotation?: number;
  slotFrame?: { widthPct: number; heightPct: number };
  mobileLite?: boolean;
  onClose: () => void;
  onSave: (payload: PhotoEditorSavePayload) => Promise<void> | void;
}) {
  const [tool, setTool] = useState<EditorToolId>("tone");
  const [edit, setEdit] = useState<EditParams>(() => ({
    ...DEFAULT_TONE,
    curves: { ...DEFAULT_CURVES },
    layers: ensureBaseLayer(undefined),
    ...(initialEdit || {}),
  }));
  const [crop, setCrop] = useState<CropData>(
    initialCrop || { x: 0, y: 0, width: 100, height: 100, straighten: 0 }
  );
  const [rotation, setRotation] = useState(initialRotation);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [textDraft, setTextDraft] = useState("Album title");
  const [brushSize, setBrushSize] = useState(28);
  const [maskErase, setMaskErase] = useState(false);
  const [cloneSource, setCloneSource] = useState<{ x: number; y: number } | null>(null);
  const [activeLayerId, setActiveLayerId] = useState<string | null>("base-image");
  const [rightTab, setRightTab] = useState<"props" | "layers" | "history" | "keys">("props");
  const [viewZoom, setViewZoom] = useState(1);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [imgReady, setImgReady] = useState(false);
  const paintingRef = useRef(false);
  const strokePointsRef = useRef<Array<{ x: number; y: number }>>([]);

  const bootstrap = useCallback(() => {
    const next: EditParams = {
      ...DEFAULT_TONE,
      curves: { ...DEFAULT_CURVES },
      fitMode: "cover",
      zoom: 1,
      panX: 0,
      panY: 0,
      layers: ensureBaseLayer(initialEdit?.layers),
      ...(initialEdit || {}),
    };
    next.layers = ensureBaseLayer(next.layers);
    setEdit(next);
    setCrop(initialCrop || { x: 0, y: 0, width: 100, height: 100, straighten: 0 });
    setRotation(initialRotation);
    const seed: HistoryEntry = {
      label: "Open",
      edit: next,
      crop: initialCrop || { x: 0, y: 0, width: 100, height: 100, straighten: 0 },
      rotation: initialRotation,
    };
    setHistory([seed]);
    setHistoryIndex(0);
    setActiveLayerId(next.layers?.[0]?.id ?? "base-image");
    setError("");
    setImgReady(false);
    setCloneSource(null);
    setViewZoom(1);
  }, [initialEdit, initialCrop, initialRotation]);

  useEffect(() => {
    if (!open) return;
    bootstrap();
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      imgRef.current = img;
      setImgReady(true);
    };
    img.onerror = () => setError("Could not load image preview");
    img.src = imageUrl;
  }, [open, imageUrl, bootstrap]);

  const commit = useCallback(
    (label: string, next: { edit?: EditParams; crop?: CropData; rotation?: number }) => {
      setHistory((h) => {
        const base = h.slice(0, historyIndex + 1);
        const entry: HistoryEntry = {
          label,
          edit: next.edit ?? edit,
          crop: next.crop ?? crop,
          rotation: next.rotation ?? rotation,
        };
        const trimmed = [...base, entry].slice(-60);
        setHistoryIndex(trimmed.length - 1);
        return trimmed;
      });
      if (next.edit) setEdit(next.edit);
      if (next.crop) setCrop(next.crop);
      if (typeof next.rotation === "number") setRotation(next.rotation);
    },
    [edit, crop, rotation, historyIndex]
  );

  const undo = useCallback(() => {
    setHistoryIndex((i) => {
      if (i <= 0) return i;
      const prev = history[i - 1];
      if (prev) {
        setEdit(prev.edit);
        setCrop(prev.crop);
        setRotation(prev.rotation);
      }
      return i - 1;
    });
  }, [history]);

  const redo = useCallback(() => {
    setHistoryIndex((i) => {
      if (i >= history.length - 1) return i;
      const next = history[i + 1];
      if (next) {
        setEdit(next.edit);
        setCrop(next.crop);
        setRotation(next.rotation);
      }
      return i + 1;
    });
  }, [history]);

  const jumpHistory = (i: number) => {
    const entry = history[i];
    if (!entry) return;
    setHistoryIndex(i);
    setEdit(entry.edit);
    setCrop(entry.crop);
    setRotation(entry.rotation);
  };

  const reset = () => {
    commit("Reset", {
      edit: {
        ...DEFAULT_TONE,
        curves: { ...DEFAULT_CURVES },
        fitMode: "cover",
        zoom: 1,
        panX: 0,
        panY: 0,
        layers: ensureBaseLayer(undefined),
      },
      crop: { x: 0, y: 0, width: 100, height: 100, straighten: 0 },
      rotation: 0,
    });
  };

  const cssFilter = useMemo(
    () => toneToCssFilter(edit, edit.curves),
    [edit]
  );

  const transform = useMemo(() => {
    const flipH = edit.flipH ? "scaleX(-1)" : "";
    const flipV = edit.flipV ? "scaleY(-1)" : "";
    const rot = `rotate(${rotation + (crop.straighten || 0) + (edit.transformRotate || 0)}deg)`;
    const zoom = `scale(${(edit.zoom ?? 1) * (edit.transformScaleX ?? 1)}, ${
      (edit.zoom ?? 1) * (edit.transformScaleY ?? 1)
    })`;
    const pan = `translate(${edit.panX ?? 0}%, ${edit.panY ?? 0}%)`;
    const skew =
      edit.skewX || edit.skewY
        ? `skew(${edit.skewX ?? 0}deg, ${edit.skewY ?? 0}deg)`
        : "";
    return [pan, rot, zoom, flipH, flipV, skew].filter(Boolean).join(" ");
  }, [edit, rotation, crop.straighten]);

  const slotAspect = slotFrame
    ? Math.max(0.2, (slotFrame.widthPct || 30) / Math.max(1, slotFrame.heightPct || 30))
    : 4 / 3;

  const pctFromEvent = (clientX: number, clientY: number, el: HTMLElement) => {
    const rect = el.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * 100,
      y: ((clientY - rect.top) / rect.height) * 100,
    };
  };

  const applyHealAt = (x: number, y: number) => {
    const stroke: HealStroke = {
      id: `heal-${Date.now()}`,
      x,
      y,
      radius: brushSize,
    };
    commit("Spot heal", {
      edit: { ...edit, healStrokes: [...(edit.healStrokes || []), stroke] },
    });
  };

  const applyCloneAt = (x: number, y: number, altKey: boolean) => {
    if (altKey || !cloneSource) {
      setCloneSource({ x, y });
      return;
    }
    commit("Clone stamp", {
      edit: {
        ...edit,
        cloneStrokes: [
          ...(edit.cloneStrokes || []),
          {
            id: `clone-${Date.now()}`,
            x,
            y,
            sourceX: cloneSource.x,
            sourceY: cloneSource.y,
            radius: brushSize,
          },
        ],
      },
    });
  };

  const finishMaskStroke = () => {
    if (!paintingRef.current || strokePointsRef.current.length < 2) {
      paintingRef.current = false;
      strokePointsRef.current = [];
      return;
    }
    const stroke: MaskStroke = {
      id: `msk-${Date.now()}`,
      points: [...strokePointsRef.current],
      radius: brushSize,
      erase: maskErase,
      hardness: 0.7,
    };
    paintingRef.current = false;
    strokePointsRef.current = [];
    const layers = (edit.layers || []).map((l) =>
      l.id === activeLayerId ? { ...l, maskEnabled: true } : l
    );
    commit(maskErase ? "Mask erase" : "Mask paint", {
      edit: {
        ...edit,
        layers,
        mask: {
          enabled: true,
          feather: edit.mask?.feather ?? 0.35,
          density: edit.mask?.density ?? 1,
          invert: edit.mask?.invert,
          strokes: [...(edit.mask?.strokes || []), stroke],
        },
      },
    });
  };

  const onStagePointer = (
    e: React.PointerEvent<HTMLDivElement>,
    phase: "down" | "move" | "up"
  ) => {
    const el = stageRef.current;
    if (!el) return;
    const { x, y } = pctFromEvent(e.clientX, e.clientY, el);

    if (tool === "heal" && phase === "down") {
      applyHealAt(x, y);
      return;
    }
    if (tool === "clone" && phase === "down") {
      applyCloneAt(x, y, e.altKey);
      return;
    }
    if ((tool === "brush" || tool === "mask") && phase === "down") {
      paintingRef.current = true;
      strokePointsRef.current = [{ x, y }];
      el.setPointerCapture(e.pointerId);
      return;
    }
    if ((tool === "brush" || tool === "mask") && phase === "move" && paintingRef.current) {
      strokePointsRef.current.push({ x, y });
      return;
    }
    if ((tool === "brush" || tool === "mask") && phase === "up") {
      finishMaskStroke();
      return;
    }
    if (tool === "hand" && phase === "move" && e.buttons === 1) {
      setEdit((ed) => ({
        ...ed,
        panX: Math.max(-50, Math.min(50, (ed.panX ?? 0) + e.movementX * 0.08)),
        panY: Math.max(-50, Math.min(50, (ed.panY ?? 0) + e.movementY * 0.08)),
      }));
    }
    if (tool === "move" && phase === "move" && e.buttons === 1) {
      setEdit((ed) => ({
        ...ed,
        panX: Math.max(-50, Math.min(50, (ed.panX ?? 0) + e.movementX * 0.1)),
        panY: Math.max(-50, Math.min(50, (ed.panY ?? 0) + e.movementY * 0.1)),
      }));
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT")) {
        return;
      }
      const meta = e.metaKey || e.ctrlKey;
      if (meta && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "[") {
        setBrushSize((s) => Math.max(4, s - 4));
        return;
      }
      if (e.key === "]") {
        setBrushSize((s) => Math.min(120, s + 4));
        return;
      }
      if (e.key.toLowerCase() === "x" && (tool === "brush" || tool === "mask")) {
        setMaskErase((v) => !v);
        return;
      }
      if (e.key === "0") {
        setViewZoom(1);
        return;
      }
      if (e.key === "?" || (e.shiftKey && e.key === "/")) {
        setShowShortcuts((v) => !v);
        return;
      }
      const matched = matchToolShortcut(e.key);
      if (matched && !meta) {
        e.preventDefault();
        if (mobileLite && ["brush", "clone", "curves", "mask"].includes(matched)) return;
        setTool(matched);
        if (matched === "layers") setRightTab("layers");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, undo, redo, onClose, tool, mobileLite]);

  const updateLayer = (id: string, patch: Partial<LayerDef>) => {
    commit("Layer edit", {
      edit: {
        ...edit,
        layers: (edit.layers || []).map((l) => (l.id === id ? { ...l, ...patch } : l)),
      },
    });
  };

  const reorderLayer = (id: string, dir: -1 | 1) => {
    const layers = [...(edit.layers || [])];
    const idx = layers.findIndex((l) => l.id === id);
    const swap = idx + dir;
    if (idx < 0 || swap < 0 || swap >= layers.length) return;
    const tmp = layers[idx]!;
    layers[idx] = layers[swap]!;
    layers[swap] = tmp;
    commit("Reorder layers", { edit: { ...edit, layers } });
  };

  const addOverlayLayer = () => {
    const id = `ly-${Date.now()}`;
    const layer: LayerDef = {
      id,
      name: `Overlay ${(edit.layers?.length || 0)}`,
      type: "overlay",
      opacity: 0.35,
      visible: true,
      blendMode: "soft-light",
      maskEnabled: false,
    };
    commit("Add overlay", { edit: { ...edit, layers: [...(edit.layers || []), layer] } });
    setActiveLayerId(id);
    setRightTab("layers");
  };

  const addAdjustLayer = () => {
    const id = `adj-${Date.now()}`;
    const layer: LayerDef = {
      id,
      name: "Curves adjust",
      type: "adjust",
      opacity: 1,
      visible: true,
      blendMode: "normal",
    };
    commit("Add adjustment", { edit: { ...edit, layers: [...(edit.layers || []), layer] } });
    setActiveLayerId(id);
    setTool("curves");
  };

  const addTextLayer = () => {
    const id = `txt-${Date.now()}`;
    const overlay = {
      id,
      text: textDraft || "Text",
      x: 50,
      y: 50,
      fontFamily: PRINT_FONTS[0]!,
      fontSize: 28,
      color: "#ffffff",
    };
    const layer: LayerDef = {
      id,
      name: overlay.text.slice(0, 24),
      type: "text",
      opacity: 1,
      visible: true,
      blendMode: "normal",
      text: overlay.text,
      fontFamily: overlay.fontFamily,
      fontSize: overlay.fontSize,
      color: overlay.color,
    };
    commit("Add text", {
      edit: {
        ...edit,
        textOverlays: [...(edit.textOverlays || []), overlay],
        layers: [...(edit.layers || []), layer],
      },
    });
    setActiveLayerId(id);
  };

  async function renderPreviewDataUrl(): Promise<string | undefined> {
    const img = imgRef.current;
    const canvas = canvasRef.current;
    if (!img || !canvas) return undefined;
    const w = img.naturalWidth || 1200;
    const h = img.naturalHeight || 900;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(
      ((rotation + (crop.straighten || 0) + (edit.transformRotate || 0)) * Math.PI) / 180
    );
    if (edit.flipH) ctx.scale(-1, 1);
    if (edit.flipV) ctx.scale(1, -1);
    const z = edit.zoom ?? 1;
    ctx.scale(z * (edit.transformScaleX ?? 1), z * (edit.transformScaleY ?? 1));
    ctx.filter = cssFilter;
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();

    for (const s of edit.healStrokes || []) {
      const cx = (s.x / 100) * w;
      const cy = (s.y / 100) * h;
      const r = (s.radius / 100) * Math.min(w, h);
      try {
        const sample = ctx.getImageData(
          Math.max(0, cx - r),
          Math.max(0, cy - r * 2),
          Math.min(w, Math.max(1, r * 2)),
          Math.min(h, Math.max(1, r * 2))
        );
        ctx.putImageData(sample, Math.max(0, cx - r), Math.max(0, cy - r));
      } catch {
        /* tainted canvas / bounds */
      }
    }

    for (const s of edit.cloneStrokes || []) {
      const cx = (s.x / 100) * w;
      const cy = (s.y / 100) * h;
      const sx = (s.sourceX / 100) * w;
      const sy = (s.sourceY / 100) * h;
      const r = (s.radius / 100) * Math.min(w, h);
      try {
        const sample = ctx.getImageData(
          Math.max(0, sx - r),
          Math.max(0, sy - r),
          Math.min(w, Math.max(1, r * 2)),
          Math.min(h, Math.max(1, r * 2))
        );
        ctx.putImageData(sample, Math.max(0, cx - r), Math.max(0, cy - r));
      } catch {
        /* ignore */
      }
    }

    for (const t of edit.textOverlays || []) {
      ctx.fillStyle = t.color;
      ctx.font = `${t.fontSize}px ${t.fontFamily}`;
      ctx.textAlign = "center";
      ctx.fillText(t.text, (t.x / 100) * w, (t.y / 100) * h);
    }

    if (edit.mask?.enabled && (edit.mask.strokes?.length || 0) > 0) {
      ctx.save();
      ctx.globalCompositeOperation = "destination-in";
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, w, h);
      for (const stroke of edit.mask.strokes || []) {
        ctx.beginPath();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.lineWidth = (stroke.radius / 100) * Math.min(w, h) * 2;
        ctx.strokeStyle = stroke.erase ? "#000" : "#fff";
        const pts = stroke.points;
        if (!pts.length) continue;
        ctx.moveTo((pts[0]!.x / 100) * w, (pts[0]!.y / 100) * h);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo((pts[i]!.x / 100) * w, (pts[i]!.y / 100) * h);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    return canvas.toDataURL("image/jpeg", 0.92);
  }

  async function handleSave() {
    setSaving(true);
    setError("");
    try {
      const previewDataUrl = await renderPreviewDataUrl();
      await onSave({
        edit_params: edit,
        crop_data: crop,
        rotation,
        filter_data: edit,
        previewDataUrl,
      });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  if (!open) return null;

  const railTools = mobileLite
    ? TOOL_RAIL.filter((t) =>
        ["move", "crop", "tone", "fit", "heal", "hand", "zoom"].includes(t.id)
      )
    : TOOL_RAIL;

  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col bg-[#0b1220] text-zinc-100"
      style={{ ["--editor-bg" as string]: "#0b1220" }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      {/* Top bar — brand mark + name, never lettermark */}
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-zinc-800 bg-[#0f172a] px-3 py-2 sm:px-4">
        <div className="flex min-w-0 items-center gap-3">
          <BrandLockup compact inverted markSize={40} className="!gap-2" />
          <div className="hidden h-6 w-px bg-zinc-700 sm:block" />
          <div className="min-w-0">
            <h2 className="truncate font-heading text-sm font-bold sm:text-base">{title}</h2>
            <p className="hidden text-[10px] text-zinc-500 sm:block">
              Layers · masks · transform · heal · history · shortcuts
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <PanelButton onClick={undo} disabled={historyIndex <= 0}>
            Undo
          </PanelButton>
          <PanelButton onClick={redo} disabled={historyIndex >= history.length - 1}>
            Redo
          </PanelButton>
          <PanelButton onClick={reset}>Reset</PanelButton>
          <PanelButton onClick={() => setShowShortcuts((v) => !v)} active={showShortcuts}>
            ?
          </PanelButton>
          <PanelButton onClick={onClose} disabled={saving}>
            Cancel
          </PanelButton>
          <button
            type="button"
            disabled={saving || !imgReady}
            onClick={() => void handleSave()}
            className="min-h-8 rounded-md bg-teal-600 px-3 text-[11px] font-bold text-white hover:bg-teal-500 disabled:opacity-40"
          >
            {saving ? "Saving…" : "Save edits"}
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Left tool rail */}
        <nav
          className="flex w-12 shrink-0 flex-col items-center gap-1 overflow-y-auto border-r border-zinc-800 bg-[#0f172a] py-2 sm:w-14"
          aria-label="Editor tools"
        >
          <BrandMark size={34} className="mb-2 ring-1 ring-amber-500/35 shadow-[0_0_0_1px_rgba(0,0,0,0.4)]" />
          {railTools.map((t) => (
            <button
              key={t.id}
              type="button"
              title={t.tip}
              aria-label={t.tip}
              aria-pressed={tool === t.id}
              onClick={() => {
                setTool(t.id);
                if (t.id === "layers") setRightTab("layers");
                if (["tone", "curves", "crop", "transform", "fit", "text", "mask"].includes(t.id)) {
                  setRightTab("props");
                }
              }}
              className={`flex h-9 w-9 flex-col items-center justify-center rounded-md text-[10px] font-bold transition sm:h-10 sm:w-10 ${
                tool === t.id
                  ? "bg-teal-600 text-white shadow"
                  : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>

        {/* Canvas */}
        <main className="relative flex min-w-0 flex-1 flex-col bg-[radial-gradient(ellipse_at_center,#1e293b_0%,#0b1220_70%)]">
          <div className="flex items-center justify-between gap-2 border-b border-zinc-800/80 px-3 py-1.5 text-[10px] text-zinc-500">
            <span>
              Tool: <strong className="text-zinc-300">{tool}</strong>
              {(tool === "brush" || tool === "mask" || tool === "heal" || tool === "clone") && (
                <> · brush {brushSize}px {maskErase && tool !== "heal" ? "· erase" : ""}</>
              )}
              {tool === "clone" && (
                <> · {cloneSource ? "Alt+click reset source" : "Alt+click set source"}</>
              )}
            </span>
            <span className="tabular-nums">View {Math.round(viewZoom * 100)}%</span>
          </div>
          <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-3 sm:p-6">
            <div
              ref={stageRef}
              className="relative max-h-full max-w-full overflow-hidden rounded-sm shadow-2xl ring-1 ring-zinc-700"
              style={{
                aspectRatio: String(slotAspect),
                width: `min(100%, ${Math.round(720 * viewZoom)}px)`,
                cursor:
                  tool === "hand"
                    ? "grab"
                    : tool === "heal" || tool === "brush" || tool === "mask" || tool === "clone"
                      ? "crosshair"
                      : tool === "zoom"
                        ? "zoom-in"
                        : "default",
              }}
              onPointerDown={(e) => onStagePointer(e, "down")}
              onPointerMove={(e) => onStagePointer(e, "move")}
              onPointerUp={(e) => onStagePointer(e, "up")}
              onPointerLeave={() => {
                if (paintingRef.current) finishMaskStroke();
              }}
              onClick={() => {
                if (tool === "zoom") setViewZoom((z) => Math.min(3, z + 0.15));
              }}
              onContextMenu={(e) => {
                if (tool === "zoom") {
                  e.preventDefault();
                  setViewZoom((z) => Math.max(0.4, z - 0.15));
                }
              }}
            >
              {!imgReady && !error && (
                <p className="absolute inset-0 flex items-center justify-center text-sm text-zinc-400">
                  Loading image…
                </p>
              )}
              {imgReady && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={imageUrl}
                  alt="Edit preview"
                  draggable={false}
                  className="max-h-full max-w-full select-none object-contain"
                  style={{
                    filter: cssFilter,
                    transform,
                    clipPath: `inset(${crop.y}% ${100 - crop.x - crop.width}% ${100 - crop.y - crop.height}% ${crop.x}%)`,
                  }}
                />
              )}

              {/* Crop guides */}
              {tool === "crop" && (
                <div
                  className="pointer-events-none absolute border-2 border-teal-400/80"
                  style={{
                    left: `${crop.x}%`,
                    top: `${crop.y}%`,
                    width: `${crop.width}%`,
                    height: `${crop.height}%`,
                    boxShadow: "0 0 0 9999px rgba(0,0,0,0.45)",
                  }}
                >
                  <div className="absolute inset-0 grid grid-cols-3 grid-rows-3">
                    {Array.from({ length: 9 }).map((_, i) => (
                      <div key={i} className="border border-white/20" />
                    ))}
                  </div>
                </div>
              )}

              {/* Transform handles */}
              {tool === "transform" && (
                <div className="pointer-events-none absolute inset-[8%] border border-dashed border-amber-300/70">
                  {["tl", "tr", "bl", "br"].map((c) => (
                    <span
                      key={c}
                      className={`absolute h-3 w-3 bg-amber-300 ${
                        c === "tl"
                          ? "-left-1.5 -top-1.5"
                          : c === "tr"
                            ? "-right-1.5 -top-1.5"
                            : c === "bl"
                              ? "-bottom-1.5 -left-1.5"
                              : "-bottom-1.5 -right-1.5"
                      }`}
                    />
                  ))}
                </div>
              )}

              {(edit.healStrokes || []).map((s) => (
                <span
                  key={s.id}
                  className="pointer-events-none absolute rounded-full border border-teal-300/50 bg-teal-200/15"
                  style={{
                    left: `${s.x}%`,
                    top: `${s.y}%`,
                    width: s.radius,
                    height: s.radius,
                    transform: "translate(-50%, -50%)",
                  }}
                />
              ))}
              {(edit.cloneStrokes || []).map((s) => (
                <span
                  key={s.id}
                  className="pointer-events-none absolute rounded-full border border-violet-300/50 bg-violet-200/10"
                  style={{
                    left: `${s.x}%`,
                    top: `${s.y}%`,
                    width: s.radius,
                    height: s.radius,
                    transform: "translate(-50%, -50%)",
                  }}
                />
              ))}
              {cloneSource && tool === "clone" && (
                <span
                  className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-violet-400"
                  style={{ left: `${cloneSource.x}%`, top: `${cloneSource.y}%` }}
                />
              )}
              {(edit.textOverlays || []).map((t) => (
                <span
                  key={t.id}
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 font-heading drop-shadow"
                  style={{
                    left: `${t.x}%`,
                    top: `${t.y}%`,
                    fontFamily: t.fontFamily,
                    fontSize: t.fontSize,
                    color: t.color,
                  }}
                >
                  {t.text}
                </span>
              ))}
              {(edit.mask?.strokes || []).map((stroke) => (
                <svg
                  key={stroke.id}
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                >
                  <polyline
                    fill="none"
                    stroke={stroke.erase ? "rgba(0,0,0,0.35)" : "rgba(20,184,166,0.45)"}
                    strokeWidth={(stroke.radius / 100) * 8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={stroke.points.map((p) => `${p.x},${p.y}`).join(" ")}
                  />
                </svg>
              ))}
              {edit.mask?.enabled && (
                <div
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/40 to-transparent"
                  style={{ opacity: (edit.mask.feather ?? 0.4) * (edit.mask.density ?? 1) }}
                />
              )}
            </div>
          </div>
          <canvas ref={canvasRef} className="hidden" />
          {showShortcuts && (
            <div className="absolute bottom-3 left-3 z-10 w-72 rounded-xl border border-zinc-700 bg-zinc-950/95 p-3 shadow-xl">
              <ShortcutsCheatSheet />
            </div>
          )}
        </main>

        {/* Right panels */}
        <aside className="flex w-[min(100%,300px)] shrink-0 flex-col border-l border-zinc-800 bg-[#0f172a] max-sm:absolute max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-20 max-sm:h-[42vh] max-sm:w-full max-sm:rounded-t-2xl max-sm:border-t">
          <div className="flex border-b border-zinc-800 text-[10px] font-bold uppercase tracking-wide">
            {(
              [
                ["props", "Props"],
                ["layers", "Layers"],
                ["history", "History"],
                ["keys", "Keys"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setRightTab(id)}
                className={`flex-1 py-2.5 ${
                  rightTab === id ? "border-b-2 border-teal-500 text-teal-300" : "text-zinc-500"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {rightTab === "layers" && (
              <LayersPanel
                layers={edit.layers || []}
                activeId={activeLayerId}
                onSelect={setActiveLayerId}
                onToggleVisible={(id) => {
                  const ly = (edit.layers || []).find((l) => l.id === id);
                  if (ly) updateLayer(id, { visible: !ly.visible });
                }}
                onToggleLock={(id) => {
                  const ly = (edit.layers || []).find((l) => l.id === id);
                  if (ly) updateLayer(id, { locked: !ly.locked });
                }}
                onOpacity={(id, opacity) => updateLayer(id, { opacity })}
                onBlend={(id, mode) => updateLayer(id, { blendMode: mode })}
                onReorder={reorderLayer}
                onDelete={(id) =>
                  commit("Delete layer", {
                    edit: { ...edit, layers: (edit.layers || []).filter((l) => l.id !== id) },
                  })
                }
                onAddOverlay={addOverlayLayer}
                onAddAdjust={addAdjustLayer}
              />
            )}

            {rightTab === "history" && (
              <HistoryPanel
                entries={history}
                index={historyIndex}
                onJump={jumpHistory}
              />
            )}

            {rightTab === "keys" && <ShortcutsCheatSheet />}

            {rightTab === "props" && (
              <div className="space-y-4 text-sm">
                {tool === "crop" && (
                  <>
                    <Slider
                      label="Straighten"
                      value={crop.straighten || 0}
                      min={-45}
                      max={45}
                      onChange={(v) => commit("Straighten", { crop: { ...crop, straighten: v } })}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <PanelButton
                        onClick={() => commit("Rotate 90°", { rotation: (rotation + 90) % 360 })}
                      >
                        Rotate 90°
                      </PanelButton>
                      <PanelButton
                        onClick={() =>
                          commit("Flip H", { edit: { ...edit, flipH: !edit.flipH } })
                        }
                      >
                        Flip H
                      </PanelButton>
                      <PanelButton
                        onClick={() =>
                          commit("Flip V", { edit: { ...edit, flipV: !edit.flipV } })
                        }
                      >
                        Flip V
                      </PanelButton>
                    </div>
                    <Slider
                      label="Crop X%"
                      value={crop.x}
                      min={0}
                      max={40}
                      onChange={(v) =>
                        commit("Crop X", {
                          crop: { ...crop, x: v, width: Math.min(100 - v, crop.width) },
                        })
                      }
                    />
                    <Slider
                      label="Crop Y%"
                      value={crop.y}
                      min={0}
                      max={40}
                      onChange={(v) =>
                        commit("Crop Y", {
                          crop: { ...crop, y: v, height: Math.min(100 - v, crop.height) },
                        })
                      }
                    />
                    <Slider
                      label="Crop W%"
                      value={crop.width}
                      min={20}
                      max={100}
                      onChange={(v) =>
                        commit("Crop W", {
                          crop: { ...crop, width: Math.min(v, 100 - crop.x) },
                        })
                      }
                    />
                    <Slider
                      label="Crop H%"
                      value={crop.height}
                      min={20}
                      max={100}
                      onChange={(v) =>
                        commit("Crop H", {
                          crop: { ...crop, height: Math.min(v, 100 - crop.y) },
                        })
                      }
                    />
                  </>
                )}

                {(tool === "tone" || tool === "move") && (
                  <ToneSliders
                    edit={edit}
                    onTone={(key, value) =>
                      commit(`Tone ${String(key)}`, { edit: { ...edit, [key]: value } })
                    }
                  />
                )}

                {tool === "curves" && (
                  <CurvesPanel
                    curves={edit.curves || DEFAULT_CURVES}
                    onChange={(curves: CurvesParams) =>
                      commit("Curves", { edit: { ...edit, curves } })
                    }
                  />
                )}

                {tool === "transform" && (
                  <>
                    <Slider
                      label="Rotate"
                      value={edit.transformRotate ?? 0}
                      min={-45}
                      max={45}
                      onChange={(v) =>
                        commit("Transform rotate", { edit: { ...edit, transformRotate: v } })
                      }
                    />
                    <Slider
                      label="Scale X %"
                      value={Math.round((edit.transformScaleX ?? 1) * 100)}
                      min={50}
                      max={200}
                      onChange={(v) =>
                        commit("Scale X", { edit: { ...edit, transformScaleX: v / 100 } })
                      }
                    />
                    <Slider
                      label="Scale Y %"
                      value={Math.round((edit.transformScaleY ?? 1) * 100)}
                      min={50}
                      max={200}
                      onChange={(v) =>
                        commit("Scale Y", { edit: { ...edit, transformScaleY: v / 100 } })
                      }
                    />
                    <Slider
                      label="Skew X"
                      value={edit.skewX ?? 0}
                      min={-30}
                      max={30}
                      onChange={(v) => commit("Skew X", { edit: { ...edit, skewX: v } })}
                    />
                    <Slider
                      label="Skew Y"
                      value={edit.skewY ?? 0}
                      min={-30}
                      max={30}
                      onChange={(v) => commit("Skew Y", { edit: { ...edit, skewY: v } })}
                    />
                  </>
                )}

                {tool === "fit" && (
                  <>
                    <p className="text-[11px] text-zinc-500">
                      Pan / zoom the subject into the slot frame for export.
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {(["cover", "contain", "fill"] as const).map((m) => (
                        <PanelButton
                          key={m}
                          active={(edit.fitMode || "cover") === m}
                          onClick={() => commit(`Fit ${m}`, { edit: { ...edit, fitMode: m } })}
                        >
                          {m}
                        </PanelButton>
                      ))}
                    </div>
                    <Slider
                      label="Zoom"
                      value={Math.round(((edit.zoom ?? 1) - 0.5) * 100)}
                      min={0}
                      max={150}
                      onChange={(v) =>
                        commit("Zoom", { edit: { ...edit, zoom: 0.5 + v / 100 } })
                      }
                    />
                    <Slider
                      label="Pan X"
                      value={edit.panX ?? 0}
                      min={-40}
                      max={40}
                      onChange={(v) => commit("Pan X", { edit: { ...edit, panX: v } })}
                    />
                    <Slider
                      label="Pan Y"
                      value={edit.panY ?? 0}
                      min={-40}
                      max={40}
                      onChange={(v) => commit("Pan Y", { edit: { ...edit, panY: v } })}
                    />
                  </>
                )}

                {(tool === "brush" || tool === "mask" || tool === "heal" || tool === "clone") && (
                  <>
                    <Slider label="Brush size" value={brushSize} min={4} max={120} onChange={setBrushSize} />
                    {(tool === "brush" || tool === "mask") && (
                      <>
                        <PanelButton active={maskErase} onClick={() => setMaskErase((v) => !v)}>
                          {maskErase ? "Erase mode (X)" : "Paint mode (X)"}
                        </PanelButton>
                        <Slider
                          label="Mask feather"
                          value={Math.round((edit.mask?.feather ?? 0.35) * 100)}
                          min={0}
                          max={100}
                          onChange={(v) =>
                            commit("Mask feather", {
                              edit: {
                                ...edit,
                                mask: {
                                  enabled: true,
                                  feather: v / 100,
                                  density: edit.mask?.density ?? 1,
                                  strokes: edit.mask?.strokes,
                                },
                              },
                            })
                          }
                        />
                        <PanelButton
                          onClick={() =>
                            commit("Clear mask", {
                              edit: {
                                ...edit,
                                mask: { enabled: false, feather: 0.35, strokes: [] },
                              },
                            })
                          }
                        >
                          Clear mask strokes
                        </PanelButton>
                      </>
                    )}
                    {tool === "heal" && (
                      <PanelButton
                        onClick={() =>
                          commit("Clear heals", { edit: { ...edit, healStrokes: [] } })
                        }
                      >
                        Clear heals
                      </PanelButton>
                    )}
                    {tool === "clone" && (
                      <PanelButton
                        onClick={() =>
                          commit("Clear clones", { edit: { ...edit, cloneStrokes: [] } })
                        }
                      >
                        Clear clones
                      </PanelButton>
                    )}
                  </>
                )}

                {tool === "text" && (
                  <>
                    <label className="block text-[11px] text-zinc-400">
                      Caption
                      <input
                        value={textDraft}
                        onChange={(e) => setTextDraft(e.target.value)}
                        className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-2 text-sm text-zinc-100"
                      />
                    </label>
                    <PanelButton onClick={addTextLayer} className="w-full">
                      Place text on photo
                    </PanelButton>
                    <p className="text-[10px] text-zinc-500">
                      Print-safe fonts: {PRINT_FONTS.join(", ")}
                    </p>
                  </>
                )}

                {tool === "hand" && (
                  <p className="text-[11px] text-zinc-500">Drag the canvas to pan the view.</p>
                )}
                {tool === "zoom" && (
                  <>
                    <p className="text-[11px] text-zinc-500">
                      Click to zoom in · right-click to zoom out · 0 to fit.
                    </p>
                    <Slider
                      label="View zoom %"
                      value={Math.round(viewZoom * 100)}
                      min={40}
                      max={300}
                      onChange={(v) => setViewZoom(v / 100)}
                    />
                  </>
                )}

                {tool === "layers" && (
                  <p className="text-[11px] text-zinc-500">
                    Open the Layers tab for opacity, blend modes, and stacking.
                  </p>
                )}

                {/* Always-available blend for top layer when blend tool-ish */}
                {tool === "blend" && (
                  <label className="block text-[11px] text-zinc-400">
                    Top layer blend
                    <select
                      className="mt-1 w-full rounded border border-zinc-700 bg-zinc-950 px-2 py-2 text-xs"
                      value={(edit.layers || []).at(-1)?.blendMode || "normal"}
                      onChange={(e) => {
                        const mode = e.target.value as BlendMode;
                        const layers = [...(edit.layers || [])];
                        if (!layers.length) return;
                        layers[layers.length - 1] = {
                          ...layers[layers.length - 1]!,
                          blendMode: mode,
                        };
                        commit("Blend mode", { edit: { ...edit, layers } });
                      }}
                    >
                      {["normal", "multiply", "screen", "overlay", "soft-light"].map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>

      {error && (
        <div className="shrink-0 border-t border-red-900/50 bg-red-950/80 px-4 py-2 text-sm text-red-200">
          {error}
        </div>
      )}
    </div>
  );
}

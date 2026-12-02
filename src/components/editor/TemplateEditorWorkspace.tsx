"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BrandLockup, BrandMark } from "@/components/brand/BrandMark";
import {
  HistoryPanel,
  LayersPanel,
  PanelButton,
  ShortcutsCheatSheet,
  Slider,
} from "@/components/editor/EditorPanels";
import type { BlendMode, LayerDef } from "@/lib/edit-params";
import { matchToolShortcut, type EditorToolId } from "@/lib/editor-shortcuts";

export type TemplateSlotLayer = {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  opacity: number;
  visible: boolean;
  locked?: boolean;
  blendMode: BlendMode;
  instruction?: string;
  previewUrl?: string | null;
};

type HistorySnap = {
  label: string;
  slots: TemplateSlotLayer[];
  guides: boolean;
  bleed: number;
};

const TOOLS: { id: EditorToolId; label: string; tip: string }[] = [
  { id: "move", label: "Mv", tip: "Move slot (V)" },
  { id: "transform", label: "Tr", tip: "Transform (T)" },
  { id: "crop", label: "Cr", tip: "Crop guides (C)" },
  { id: "text", label: "Tx", tip: "Text overlay (I)" },
  { id: "layers", label: "Ly", tip: "Layers (L)" },
  { id: "hand", label: "Hn", tip: "Hand (H)" },
  { id: "zoom", label: "Zm", tip: "Zoom (Z)" },
];

export function TemplateEditorWorkspace({
  open,
  title = "Template editor",
  sheetPreviewUrl,
  aspect = 15 / 28,
  initialSlots,
  onClose,
  onSave,
  onEditPhoto,
}: {
  open: boolean;
  title?: string;
  sheetPreviewUrl?: string | null;
  aspect?: number;
  initialSlots: TemplateSlotLayer[];
  onClose: () => void;
  onSave: (slots: TemplateSlotLayer[]) => Promise<void> | void;
  onEditPhoto?: (slotId: string) => void;
}) {
  const [tool, setTool] = useState<EditorToolId>("move");
  const [slots, setSlots] = useState<TemplateSlotLayer[]>(initialSlots);
  const [activeId, setActiveId] = useState<string | null>(initialSlots[0]?.id ?? null);
  const [history, setHistory] = useState<HistorySnap[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [guides, setGuides] = useState(true);
  const [bleed, setBleed] = useState(3);
  const [viewZoom, setViewZoom] = useState(1);
  const [rightTab, setRightTab] = useState<"props" | "layers" | "history" | "keys">("layers");
  const [saving, setSaving] = useState(false);
  const [showKeys, setShowKeys] = useState(false);
  const [drag, setDrag] = useState<{
    id: string;
    ox: number;
    oy: number;
    sx: number;
    sy: number;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    setSlots(initialSlots);
    setActiveId(initialSlots[0]?.id ?? null);
    const seed: HistorySnap = { label: "Open sheet", slots: initialSlots, guides: true, bleed: 3 };
    setHistory([seed]);
    setHistoryIndex(0);
    setGuides(true);
    setBleed(3);
    setViewZoom(1);
  }, [open, initialSlots]);

  const commit = useCallback(
    (label: string, nextSlots: TemplateSlotLayer[], nextGuides = guides, nextBleed = bleed) => {
      setHistory((h) => {
        const base = h.slice(0, historyIndex + 1);
        const trimmed = [
          ...base,
          { label, slots: nextSlots, guides: nextGuides, bleed: nextBleed },
        ].slice(-60);
        setHistoryIndex(trimmed.length - 1);
        return trimmed;
      });
      setSlots(nextSlots);
      setGuides(nextGuides);
      setBleed(nextBleed);
    },
    [guides, bleed, historyIndex]
  );

  const undo = () => {
    setHistoryIndex((i) => {
      if (i <= 0) return i;
      const prev = history[i - 1];
      if (prev) {
        setSlots(prev.slots);
        setGuides(prev.guides);
        setBleed(prev.bleed);
      }
      return i - 1;
    });
  };

  const redo = () => {
    setHistoryIndex((i) => {
      if (i >= history.length - 1) return i;
      const next = history[i + 1];
      if (next) {
        setSlots(next.slots);
        setGuides(next.guides);
        setBleed(next.bleed);
      }
      return i + 1;
    });
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
      const meta = e.metaKey || e.ctrlKey;
      if (meta && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (e.key === "Escape") {
        onClose();
        return;
      }
      const matched = matchToolShortcut(e.key);
      if (matched && !meta) {
        setTool(matched);
        if (matched === "layers") setRightTab("layers");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const layers: LayerDef[] = useMemo(
    () =>
      [...slots]
        .sort((a, b) => a.zIndex - b.zIndex)
        .map((s) => ({
          id: s.id,
          name: s.name,
          type: "image" as const,
          opacity: s.opacity,
          visible: s.visible,
          locked: s.locked,
          blendMode: s.blendMode,
        })),
    [slots]
  );

  const active = slots.find((s) => s.id === activeId) || null;

  const patchActive = (patch: Partial<TemplateSlotLayer>, label: string) => {
    if (!activeId) return;
    commit(
      label,
      slots.map((s) => (s.id === activeId ? { ...s, ...patch } : s))
    );
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-[#0b1220] text-zinc-100" role="dialog" aria-modal>
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-zinc-800 bg-[#0f172a] px-3 py-2">
        <div className="flex min-w-0 items-center gap-3">
          <BrandLockup compact inverted markSize={40} />
          <div className="hidden h-6 w-px bg-zinc-700 sm:block" />
          <div className="min-w-0">
            <h2 className="truncate font-heading text-sm font-bold">{title}</h2>
            <p className="text-[10px] text-zinc-500">Gambit sheet · slots · guides · bleed</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <PanelButton onClick={undo} disabled={historyIndex <= 0}>
            Undo
          </PanelButton>
          <PanelButton onClick={redo} disabled={historyIndex >= history.length - 1}>
            Redo
          </PanelButton>
          <PanelButton onClick={() => setShowKeys((v) => !v)} active={showKeys}>
            ?
          </PanelButton>
          <PanelButton onClick={onClose}>Cancel</PanelButton>
          <button
            type="button"
            disabled={saving}
            className="min-h-8 rounded-md bg-teal-600 px-3 text-[11px] font-bold text-white"
            onClick={async () => {
              setSaving(true);
              try {
                await onSave(slots);
                onClose();
              } finally {
                setSaving(false);
              }
            }}
          >
            {saving ? "Saving…" : "Save template"}
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <nav className="flex w-12 flex-col items-center gap-1 border-r border-zinc-800 bg-[#0f172a] py-2 sm:w-14">
          <BrandMark size={34} className="mb-2 ring-1 ring-amber-500/35" />
          {TOOLS.map((t) => (
            <button
              key={t.id}
              type="button"
              title={t.tip}
              aria-pressed={tool === t.id}
              onClick={() => setTool(t.id)}
              className={`flex h-9 w-9 items-center justify-center rounded-md text-[10px] font-bold ${
                tool === t.id ? "bg-teal-600 text-white" : "text-zinc-400 hover:bg-zinc-800"
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>

        <main className="relative flex min-w-0 flex-1 items-center justify-center overflow-auto bg-[radial-gradient(ellipse_at_center,#1e293b,#0b1220)] p-4">
          <div
            className="relative overflow-hidden rounded-sm bg-zinc-900 shadow-2xl ring-1 ring-zinc-700"
            style={{
              aspectRatio: String(aspect),
              width: `min(100%, ${Math.round(520 * viewZoom)}px)`,
            }}
            onPointerMove={(e) => {
              if (!drag || tool !== "move") return;
              const rect = e.currentTarget.getBoundingClientRect();
              const dx = ((e.clientX - drag.ox) / rect.width) * 100;
              const dy = ((e.clientY - drag.oy) / rect.height) * 100;
              setSlots((prev) =>
                prev.map((s) =>
                  s.id === drag.id
                    ? {
                        ...s,
                        x: Math.max(0, Math.min(100 - s.width, drag.sx + dx)),
                        y: Math.max(0, Math.min(100 - s.height, drag.sy + dy)),
                      }
                    : s
                )
              );
            }}
            onPointerUp={() => {
              if (drag) {
                commit("Move slot", slots);
                setDrag(null);
              }
            }}
          >
            {sheetPreviewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={sheetPreviewUrl} alt="" className="absolute inset-0 h-full w-full object-cover opacity-40" />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-zinc-800 to-zinc-950" />
            )}

            {guides && (
              <div
                className="pointer-events-none absolute border border-dashed border-rose-400/50"
                style={{ inset: `${bleed}%` }}
              />
            )}

            {slots
              .filter((s) => s.visible)
              .sort((a, b) => a.zIndex - b.zIndex)
              .map((slot) => (
                <button
                  key={slot.id}
                  type="button"
                  className={`absolute overflow-hidden border-2 text-left transition ${
                    activeId === slot.id
                      ? "border-teal-400 shadow-[0_0_0_1px_rgba(45,212,191,0.4)]"
                      : "border-emerald-400/50"
                  }`}
                  style={{
                    left: `${slot.x}%`,
                    top: `${slot.y}%`,
                    width: `${slot.width}%`,
                    height: `${slot.height}%`,
                    opacity: slot.opacity,
                    cursor: tool === "move" && !slot.locked ? "move" : "pointer",
                  }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setActiveId(slot.id);
                    if (tool === "move" && !slot.locked) {
                      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                      setDrag({
                        id: slot.id,
                        ox: e.clientX,
                        oy: e.clientY,
                        sx: slot.x,
                        sy: slot.y,
                      });
                    }
                  }}
                  onDoubleClick={() => onEditPhoto?.(slot.id)}
                >
                  {slot.previewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={slot.previewUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <span className="flex h-full items-center justify-center bg-teal-500/15 px-1 text-[9px] font-semibold text-teal-100">
                      {slot.name}
                    </span>
                  )}
                  {tool === "transform" && activeId === slot.id && (
                    <span className="pointer-events-none absolute inset-0 border border-dashed border-amber-300/80" />
                  )}
                </button>
              ))}
          </div>
          {showKeys && (
            <div className="absolute bottom-3 left-3 w-72 rounded-xl border border-zinc-700 bg-zinc-950/95 p-3">
              <ShortcutsCheatSheet />
            </div>
          )}
        </main>

        <aside className="flex w-[min(100%,300px)] flex-col border-l border-zinc-800 bg-[#0f172a] max-sm:absolute max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-20 max-sm:h-[42vh] max-sm:w-full">
          <div className="flex border-b border-zinc-800 text-[10px] font-bold uppercase">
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
                layers={layers}
                activeId={activeId}
                onSelect={setActiveId}
                onToggleVisible={(id) =>
                  commit(
                    "Toggle visible",
                    slots.map((s) => (s.id === id ? { ...s, visible: !s.visible } : s))
                  )
                }
                onToggleLock={(id) =>
                  commit(
                    "Toggle lock",
                    slots.map((s) => (s.id === id ? { ...s, locked: !s.locked } : s))
                  )
                }
                onOpacity={(id, opacity) =>
                  commit(
                    "Slot opacity",
                    slots.map((s) => (s.id === id ? { ...s, opacity } : s))
                  )
                }
                onBlend={(id, mode) =>
                  commit(
                    "Slot blend",
                    slots.map((s) => (s.id === id ? { ...s, blendMode: mode } : s))
                  )
                }
                onReorder={(id, dir) => {
                  const ordered = [...slots].sort((a, b) => a.zIndex - b.zIndex);
                  const idx = ordered.findIndex((s) => s.id === id);
                  const swap = idx + dir;
                  if (idx < 0 || swap < 0 || swap >= ordered.length) return;
                  const a = ordered[idx]!;
                  const b = ordered[swap]!;
                  commit(
                    "Reorder slots",
                    slots.map((s) => {
                      if (s.id === a.id) return { ...s, zIndex: b.zIndex };
                      if (s.id === b.id) return { ...s, zIndex: a.zIndex };
                      return s;
                    })
                  );
                }}
                onDelete={() => undefined}
                onAddOverlay={() => undefined}
                onAddAdjust={() => undefined}
              />
            )}
            {rightTab === "history" && (
              <HistoryPanel
                entries={history}
                index={historyIndex}
                onJump={(i) => {
                  const entry = history[i];
                  if (!entry) return;
                  setHistoryIndex(i);
                  setSlots(entry.slots);
                  setGuides(entry.guides);
                  setBleed(entry.bleed);
                }}
              />
            )}
            {rightTab === "keys" && <ShortcutsCheatSheet />}
            {rightTab === "props" && active && (
              <div className="space-y-3">
                <p className="text-xs font-semibold text-zinc-200">{active.name}</p>
                {active.instruction && (
                  <p className="rounded-md border border-zinc-700 bg-zinc-950/60 p-2 text-[11px] text-zinc-400">
                    {active.instruction}
                  </p>
                )}
                <Slider
                  label="X %"
                  value={Math.round(active.x)}
                  min={0}
                  max={90}
                  onChange={(v) => patchActive({ x: v }, "Slot X")}
                />
                <Slider
                  label="Y %"
                  value={Math.round(active.y)}
                  min={0}
                  max={90}
                  onChange={(v) => patchActive({ y: v }, "Slot Y")}
                />
                <Slider
                  label="Width %"
                  value={Math.round(active.width)}
                  min={5}
                  max={100}
                  onChange={(v) => patchActive({ width: v }, "Slot W")}
                />
                <Slider
                  label="Height %"
                  value={Math.round(active.height)}
                  min={5}
                  max={100}
                  onChange={(v) => patchActive({ height: v }, "Slot H")}
                />
                <label className="flex items-center gap-2 text-[11px] text-zinc-400">
                  <input
                    type="checkbox"
                    checked={guides}
                    onChange={(e) => commit("Guides", slots, e.target.checked, bleed)}
                  />
                  Show bleed / safe guides
                </label>
                <Slider
                  label="Bleed %"
                  value={bleed}
                  min={0}
                  max={8}
                  onChange={(v) => commit("Bleed", slots, guides, v)}
                />
                <Slider
                  label="View zoom %"
                  value={Math.round(viewZoom * 100)}
                  min={50}
                  max={200}
                  onChange={(v) => setViewZoom(v / 100)}
                />
                {onEditPhoto && (
                  <PanelButton className="w-full" onClick={() => onEditPhoto(active.id)}>
                    Open photo editor for slot
                  </PanelButton>
                )}
              </div>
            )}
            {rightTab === "props" && !active && (
              <p className="text-[11px] text-zinc-500">Select a slot on the gambit sheet.</p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

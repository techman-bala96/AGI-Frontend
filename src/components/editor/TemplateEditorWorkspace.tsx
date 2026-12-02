"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  HistoryPanel,
  LayersPanel,
  PanelButton,
  ShortcutsCheatSheet,
  Slider,
} from "@/components/editor/EditorPanels";
import {
  EditorShell,
  type EditorShellPanelId,
} from "@/components/editor/EditorShell";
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
  { id: "move", label: "V", tip: "Move" },
  { id: "transform", label: "T", tip: "Transform" },
  { id: "crop", label: "C", tip: "Crop guides" },
  { id: "text", label: "I", tip: "Type" },
  { id: "layers", label: "L", tip: "Layers" },
  { id: "hand", label: "H", tip: "Hand" },
  { id: "zoom", label: "Z", tip: "Zoom" },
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
  const [viewZoom, setViewZoom] = useState(100);
  const [rightTab, setRightTab] = useState<EditorShellPanelId>("layers");
  const [mobilePanel, setMobilePanel] = useState(false);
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
    setViewZoom(100);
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

  const scale = viewZoom / 100;

  const panelContent = (
    <>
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
      {(rightTab === "props" || rightTab === "adjust") && (
        <div className="space-y-3 px-1 text-xs text-white/80">
          {active ? (
            <>
              <p className="font-semibold text-white">{active.name}</p>
              {active.instruction && (
                <p className="rounded border border-white/10 bg-black/30 p-2 text-[11px] text-white/50">
                  {active.instruction}
                </p>
              )}
              <Slider label="X %" value={Math.round(active.x)} min={0} max={90} onChange={(v) => patchActive({ x: v }, "Slot X")} />
              <Slider label="Y %" value={Math.round(active.y)} min={0} max={90} onChange={(v) => patchActive({ y: v }, "Slot Y")} />
              <Slider label="Width %" value={Math.round(active.width)} min={5} max={100} onChange={(v) => patchActive({ width: v }, "Slot W")} />
              <Slider label="Height %" value={Math.round(active.height)} min={5} max={100} onChange={(v) => patchActive({ height: v }, "Slot H")} />
              <label className="flex items-center gap-2 text-white/60">
                <input type="checkbox" checked={guides} onChange={(e) => commit("Guides", slots, e.target.checked, bleed)} />
                Bleed / safe guides
              </label>
              <Slider label="Bleed %" value={bleed} min={0} max={8} onChange={(v) => commit("Bleed", slots, guides, v)} />
              {onEditPhoto && (
                <PanelButton className="w-full" onClick={() => onEditPhoto(active.id)}>
                  Open photo editor for slot
                </PanelButton>
              )}
            </>
          ) : (
            <p className="text-white/45">Select a slot on the gambit sheet.</p>
          )}
        </div>
      )}
    </>
  );

  return (
    <div className="fixed inset-0 z-[60]">
      <EditorShell
        mode="template"
        title={title}
        subtitle="Slot frames · masks · overlays · type · transform — Photoshop-class Gambit canvas"
        tools={TOOLS}
        tool={tool}
        onToolChange={(id) => {
          setTool(id as EditorToolId);
          if (id === "layers") setRightTab("layers");
          else setRightTab("props");
        }}
        panel={rightTab}
        onPanelChange={setRightTab}
        panels={["layers", "adjust", "history", "props", "keys"]}
        panelContent={panelContent}
        zoom={viewZoom}
        onZoomChange={setViewZoom}
        showGuides={guides}
        onToggleGuides={() => commit("Guides", slots, !guides, bleed)}
        canUndo={historyIndex > 0}
        canRedo={historyIndex < history.length - 1}
        onUndo={undo}
        onRedo={redo}
        mobilePanelOpen={mobilePanel}
        onMobilePanelToggle={() => setMobilePanel((v) => !v)}
        headerActions={
          <>
            <PanelButton onClick={() => setShowKeys((v) => !v)} active={showKeys}>?</PanelButton>
            <PanelButton onClick={onClose}>Cancel</PanelButton>
            <button
              type="button"
              disabled={saving}
              className="rounded bg-[var(--browse-ember)] px-3 py-1 text-[11px] font-bold text-black disabled:opacity-40"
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
              {saving ? "Saving…" : "Save"}
            </button>
          </>
        }
        canvas={
          <div className="flex h-full items-center justify-center p-4">
            <div
              className="relative overflow-hidden rounded-sm bg-zinc-900 shadow-2xl ring-1 ring-white/10"
              style={{
                aspectRatio: String(aspect),
                width: `min(100%, ${Math.round(520 * scale)}px)`,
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
                <div className="absolute inset-0 bg-gradient-to-br from-[#2a2218] via-[#12141a] to-[#1a1216]" />
              )}
              {guides && (
                <div className="pointer-events-none absolute border border-dashed border-pink-400/40" style={{ inset: `${bleed}%` }} />
              )}
              {guides && (
                <>
                  <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-cyan-400/35" />
                  <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-cyan-400/35" />
                </>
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
                        ? "border-[var(--browse-ember)] shadow-[0_0_0_1px_rgba(196,163,90,0.35)]"
                        : "border-white/25"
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
                      setRightTab("props");
                      if (tool === "move" && !slot.locked) {
                        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                        setDrag({ id: slot.id, ox: e.clientX, oy: e.clientY, sx: slot.x, sy: slot.y });
                      }
                    }}
                    onDoubleClick={() => onEditPhoto?.(slot.id)}
                  >
                    {slot.previewUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={slot.previewUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <span className="flex h-full items-center justify-center bg-white/5 px-1 text-[9px] font-semibold text-white/80">
                        {slot.name}
                      </span>
                    )}
                    {tool === "transform" && activeId === slot.id && (
                      <span className="pointer-events-none absolute inset-0 border border-dashed border-[var(--browse-ember)]/80" />
                    )}
                  </button>
                ))}
              {showKeys && (
                <div className="absolute bottom-3 left-3 w-72 rounded-xl border border-white/10 bg-[#1e1e1e]/95 p-3">
                  <ShortcutsCheatSheet />
                </div>
              )}
            </div>
          </div>
        }
      />
    </div>
  );
}

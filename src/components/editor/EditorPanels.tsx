"use client";

import {
  BLEND_MODES,
  DEFAULT_CURVES,
  type BlendMode,
  type CurvesParams,
  type EditParams,
  type LayerDef,
} from "@/lib/edit-params";
import { SHORTCUT_HELP } from "@/lib/editor-shortcuts";

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 flex justify-between text-[11px] font-medium text-zinc-400">
        <span>{label}</span>
        <span className="tabular-nums text-zinc-300">{value}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-teal-500"
      />
    </label>
  );
}

export function PanelButton({
  children,
  active,
  onClick,
  disabled,
  className = "",
}: {
  children: React.ReactNode;
  active?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`min-h-8 rounded-md px-2.5 text-[11px] font-semibold transition disabled:opacity-40 ${
        active
          ? "bg-teal-600 text-white"
          : "bg-zinc-800 text-zinc-200 hover:bg-zinc-700"
      } ${className}`}
    >
      {children}
    </button>
  );
}

export function LayersPanel({
  layers,
  activeId,
  onSelect,
  onToggleVisible,
  onToggleLock,
  onOpacity,
  onBlend,
  onReorder,
  onDelete,
  onAddOverlay,
  onAddAdjust,
}: {
  layers: LayerDef[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onToggleVisible: (id: string) => void;
  onToggleLock: (id: string) => void;
  onOpacity: (id: string, opacity: number) => void;
  onBlend: (id: string, mode: BlendMode) => void;
  onReorder: (id: string, dir: -1 | 1) => void;
  onDelete: (id: string) => void;
  onAddOverlay: () => void;
  onAddAdjust: () => void;
}) {
  const ordered = [...layers].reverse();
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-zinc-800 px-3 py-2">
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Layers</h3>
        <div className="flex gap-1">
          <PanelButton onClick={onAddAdjust}>+ Adjust</PanelButton>
          <PanelButton onClick={onAddOverlay}>+ Overlay</PanelButton>
        </div>
      </div>
      <ul className="flex-1 space-y-1 overflow-y-auto p-2">
        {ordered.map((ly) => (
          <li key={ly.id}>
            <button
              type="button"
              onClick={() => onSelect(ly.id)}
              className={`w-full rounded-lg border px-2 py-2 text-left transition ${
                activeId === ly.id
                  ? "border-teal-500/60 bg-teal-500/10"
                  : "border-zinc-800 bg-zinc-900/80 hover:border-zinc-700"
              }`}
            >
              <div className="flex items-center gap-2">
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-zinc-800 text-[9px] font-bold uppercase text-zinc-400"
                  aria-hidden
                >
                  {ly.type === "image" ? "img" : ly.type === "text" ? "T" : ly.type === "adjust" ? "fx" : "ov"}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-zinc-100">{ly.name}</p>
                  <p className="truncate text-[10px] text-zinc-500">
                    {ly.blendMode} · {Math.round(ly.opacity * 100)}%
                    {ly.maskEnabled ? " · mask" : ""}
                  </p>
                </div>
                <div className="flex flex-col gap-0.5">
                  <button
                    type="button"
                    title={ly.visible ? "Hide" : "Show"}
                    className="rounded px-1 text-[10px] font-semibold text-zinc-400 hover:bg-zinc-800"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleVisible(ly.id);
                    }}
                  >
                    {ly.visible ? "On" : "Off"}
                  </button>
                  <button
                    type="button"
                    title={ly.locked ? "Unlock" : "Lock"}
                    className="rounded px-1 text-[10px] font-semibold text-zinc-400 hover:bg-zinc-800"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleLock(ly.id);
                    }}
                  >
                    {ly.locked ? "Lock" : "Edit"}
                  </button>
                </div>
              </div>
              {activeId === ly.id && (
                <div className="mt-2 space-y-2" onClick={(e) => e.stopPropagation()}>
                  <Slider
                    label="Opacity"
                    value={Math.round(ly.opacity * 100)}
                    min={0}
                    max={100}
                    onChange={(v) => onOpacity(ly.id, v / 100)}
                  />
                  <label className="block text-[10px] text-zinc-500">
                    Blend
                    <select
                      className="mt-1 w-full rounded border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-xs text-zinc-200"
                      value={ly.blendMode}
                      onChange={(e) => onBlend(ly.id, e.target.value as BlendMode)}
                    >
                      {BLEND_MODES.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="flex flex-wrap gap-1">
                    <PanelButton onClick={() => onReorder(ly.id, 1)}>Up</PanelButton>
                    <PanelButton onClick={() => onReorder(ly.id, -1)}>Down</PanelButton>
                    {!ly.locked && ly.type !== "image" && (
                      <PanelButton onClick={() => onDelete(ly.id)}>Delete</PanelButton>
                    )}
                  </div>
                </div>
              )}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function HistoryPanel({
  entries,
  index,
  onJump,
}: {
  entries: { label: string }[];
  index: number;
  onJump: (i: number) => void;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-zinc-800 px-3 py-2">
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">History</h3>
      </div>
      <ul className="flex-1 overflow-y-auto p-2">
        {entries.map((e, i) => (
          <li key={`${e.label}-${i}`}>
            <button
              type="button"
              onClick={() => onJump(i)}
              className={`mb-0.5 w-full rounded-md px-2 py-1.5 text-left text-[11px] ${
                i === index
                  ? "bg-teal-600/20 font-semibold text-teal-200"
                  : i > index
                    ? "text-zinc-600"
                    : "text-zinc-300 hover:bg-zinc-800"
              }`}
            >
              {e.label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CurvesPanel({
  curves,
  onChange,
}: {
  curves: CurvesParams;
  onChange: (c: CurvesParams) => void;
}) {
  const mid = curves.rgb?.[1]?.y ?? 128;
  return (
    <div className="space-y-3">
      <p className="text-[11px] text-zinc-500">
        Levels-style master curve. Midtones drag the center point; blacks/whites clip ends.
      </p>
      <div className="relative h-28 rounded-lg border border-zinc-700 bg-zinc-950">
        <svg viewBox="0 0 255 255" className="h-full w-full p-2" aria-hidden>
          <line x1="0" y1="255" x2="255" y2="0" stroke="#3f3f46" strokeWidth="1" />
          <polyline
            fill="none"
            stroke="#14b8a6"
            strokeWidth="3"
            points={`0,${255 - (curves.rgb?.[0]?.y ?? 0)} 128,${255 - mid} 255,${255 - (curves.rgb?.[2]?.y ?? 255)}`}
          />
        </svg>
      </div>
      <Slider
        label="Midtones"
        value={mid}
        min={16}
        max={240}
        onChange={(v) =>
          onChange({
            ...curves,
            rgb: [
              { x: 0, y: curves.rgb?.[0]?.y ?? 0 },
              { x: 128, y: v },
              { x: 255, y: curves.rgb?.[2]?.y ?? 255 },
            ],
          })
        }
      />
      <Slider
        label="Blacks"
        value={curves.blacks ?? 0}
        min={-50}
        max={50}
        onChange={(v) => onChange({ ...curves, blacks: v })}
      />
      <Slider
        label="Whites"
        value={curves.whites ?? 0}
        min={-50}
        max={50}
        onChange={(v) => onChange({ ...curves, whites: v })}
      />
      <Slider
        label="Gamma ×100"
        value={Math.round((curves.gamma ?? 1) * 100)}
        min={50}
        max={200}
        onChange={(v) => onChange({ ...curves, gamma: v / 100 })}
      />
      <PanelButton
        onClick={() => onChange({ ...DEFAULT_CURVES })}
        className="w-full"
      >
        Reset curves
      </PanelButton>
    </div>
  );
}

export function ShortcutsCheatSheet() {
  return (
    <div className="space-y-1">
      <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Shortcuts</h3>
      <ul className="max-h-48 space-y-1 overflow-y-auto text-[10px]">
        {SHORTCUT_HELP.map((row) => (
          <li key={row.keys} className="flex justify-between gap-2 text-zinc-400">
            <kbd className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-zinc-200">{row.keys}</kbd>
            <span className="text-right">{row.action}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ToneSliders({
  edit,
  onTone,
}: {
  edit: EditParams;
  onTone: (key: keyof EditParams, value: number) => void;
}) {
  const keys = [
    ["exposure", "Exposure"],
    ["brightness", "Brightness"],
    ["contrast", "Contrast"],
    ["highlights", "Highlights"],
    ["shadows", "Shadows"],
    ["saturation", "Saturation"],
    ["temperature", "Temperature"],
    ["tint", "Tint"],
    ["vignette", "Vignette"],
  ] as const;
  return (
    <div className="space-y-3">
      {keys.map(([key, label]) => (
        <Slider
          key={key}
          label={label}
          value={(edit[key] as number) ?? 0}
          min={-100}
          max={100}
          onChange={(v) => onTone(key, v)}
        />
      ))}
    </div>
  );
}

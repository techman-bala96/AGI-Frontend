"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { BrandMarkIcon, BRAND_NAME } from "@/components/browse/BrandMark";

export type EditorShellTool = {
  id: string;
  label: string;
  tip: string;
};

export type EditorShellPanelId = "layers" | "adjust" | "history" | "props" | "keys";

const PANEL_LABELS: Record<EditorShellPanelId, string> = {
  layers: "Layers",
  adjust: "Adjust",
  history: "History",
  props: "Props",
  keys: "Keys",
};

/**
 * Shared Photoshop-class chrome for photo + template editors.
 * Matches the approved unified studio shell (mandala-fold mark + product name).
 */
export function EditorShell({
  mode,
  title,
  subtitle,
  albumId,
  backHref,
  tools,
  tool,
  onToolChange,
  options,
  canvas,
  panel,
  onPanelChange,
  panels = ["layers", "adjust", "history", "props"],
  panelContent,
  headerActions,
  zoom,
  onZoomChange,
  showGuides,
  onToggleGuides,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  mobilePanelOpen,
  onMobilePanelToggle,
}: {
  mode: "photo" | "template";
  title: string;
  subtitle: string;
  albumId?: string | null;
  backHref?: string;
  tools: EditorShellTool[];
  tool: string;
  onToolChange: (id: string) => void;
  options?: ReactNode;
  canvas: ReactNode;
  panel: EditorShellPanelId;
  onPanelChange: (id: EditorShellPanelId) => void;
  panels?: EditorShellPanelId[];
  panelContent: ReactNode;
  headerActions?: ReactNode;
  zoom: number;
  onZoomChange: (z: number) => void;
  showGuides?: boolean;
  onToggleGuides?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  mobilePanelOpen?: boolean;
  onMobilePanelToggle?: () => void;
}) {
  const activeTip = tools.find((t) => t.id === tool)?.tip ?? tool;

  return (
    <div
      className="flex h-[100dvh] flex-col bg-[#1e1e1e] text-[#e8e6e3]"
      style={{ ["--browse-ember" as string]: "var(--browse-ember, #c4a35a)" }}
      role="dialog"
      aria-modal="true"
      aria-label={`${BRAND_NAME} · ${title}`}
      data-editor-mode={mode}
    >
      <header className="flex shrink-0 items-center gap-2 border-b border-white/10 bg-[#2a2a2a] px-2 py-2 text-xs sm:gap-3 sm:px-3 sm:text-sm">
        {backHref ? (
          <Link href={backHref} className="shrink-0 text-white/50 transition hover:text-white">
            ←
          </Link>
        ) : null}
        <span className="flex min-w-0 items-center gap-2 text-white/90">
          <span className="relative h-7 w-7 shrink-0 overflow-hidden rounded-sm ring-1 ring-white/15 sm:h-8 sm:w-8">
            <BrandMarkIcon size={32} className="h-full w-full" />
          </span>
          <span className="font-heading hidden truncate text-sm font-bold sm:inline">
            {BRAND_NAME}
          </span>
        </span>
        <span className="hidden text-white/25 sm:inline">|</span>
        <span className="truncate font-medium text-[var(--browse-ember)]">{title}</span>
        {albumId ? <span className="hidden text-white/35 lg:inline">Album #{albumId}</span> : null}
        <div className="ml-auto flex flex-wrap items-center justify-end gap-0.5 sm:gap-2">
          {onMobilePanelToggle ? (
            <button
              type="button"
              onClick={onMobilePanelToggle}
              className="rounded px-2 py-1 hover:bg-white/10 md:hidden"
            >
              Panels
            </button>
          ) : null}
          {onUndo ? (
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              className="rounded px-2 py-1 hover:bg-white/10 disabled:opacity-40"
              title="Undo"
            >
              Undo
            </button>
          ) : null}
          {onRedo ? (
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              className="hidden rounded px-2 py-1 hover:bg-white/10 disabled:opacity-40 sm:inline"
              title="Redo"
            >
              Redo
            </button>
          ) : null}
          {onToggleGuides ? (
            <button
              type="button"
              onClick={onToggleGuides}
              className={`hidden rounded px-2 py-1 hover:bg-white/10 sm:inline ${
                showGuides ? "text-[var(--browse-ember)]" : ""
              }`}
            >
              Guides
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => onZoomChange(Math.max(25, zoom - 10))}
            className="rounded px-2 py-1 hover:bg-white/10"
          >
            −
          </button>
          <span className="min-w-[2.5rem] text-center text-white/60 sm:min-w-[3rem]">{zoom}%</span>
          <button
            type="button"
            onClick={() => onZoomChange(Math.min(400, zoom + 10))}
            className="rounded px-2 py-1 hover:bg-white/10"
          >
            +
          </button>
          {headerActions}
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <aside
          className="flex shrink-0 gap-0.5 overflow-x-auto border-b border-white/10 bg-[#252525] px-1 py-1 md:w-12 md:flex-col md:overflow-x-visible md:border-b-0 md:border-r md:px-0 md:py-2"
          aria-label="Editor tools"
        >
          <span className="mx-auto mb-1 hidden h-7 w-7 overflow-hidden rounded-sm ring-1 ring-white/15 md:block">
            <BrandMarkIcon size={28} className="h-full w-full" />
          </span>
          {tools.map((t) => (
            <button
              key={t.id}
              type="button"
              title={t.tip}
              aria-label={t.tip}
              aria-pressed={tool === t.id}
              onClick={() => onToolChange(t.id)}
              className={`mx-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded text-xs font-bold transition md:mx-1 md:w-auto ${
                tool === t.id
                  ? "bg-[#c4a35a] text-black shadow"
                  : "text-white/70 hover:bg-white/10 hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-white/10 bg-[#2f2f2f] px-2 py-1.5 text-xs text-white/70 sm:gap-3 sm:px-3">
            <span className="font-semibold text-white/90">{activeTip}</span>
            <span className="hidden text-white/25 sm:inline">·</span>
            <span className="hidden sm:inline">{subtitle}</span>
            {options}
          </div>
          <div className="relative min-h-0 flex-1 overflow-auto bg-[#141414]">{canvas}</div>
        </div>

        <aside
          className={`flex shrink-0 flex-col border-white/10 bg-[#252525] md:w-[240px] md:border-l lg:w-[280px] ${
            mobilePanelOpen
              ? "fixed inset-x-0 bottom-0 z-50 max-h-[55vh] rounded-t-lg border-t shadow-2xl md:static md:max-h-none md:rounded-none md:shadow-none"
              : "hidden md:flex"
          }`}
        >
          <div className="flex border-b border-white/10 text-[11px] font-semibold uppercase tracking-wide">
            {panels.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => onPanelChange(id)}
                className={`flex-1 px-1 py-2 ${
                  panel === id ? "bg-[#333] text-white" : "text-white/45 hover:text-white"
                }`}
              >
                {PANEL_LABELS[id]}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-2 text-sm">{panelContent}</div>
        </aside>
      </div>
    </div>
  );
}

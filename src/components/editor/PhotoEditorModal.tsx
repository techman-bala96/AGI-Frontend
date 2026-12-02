"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BLEND_MODES,
  DEFAULT_TONE,
  toneToCssFilter,
  type BlendMode,
  type CropData,
  type EditParams,
  type HealStroke,
  type LayerDef,
} from "@/lib/edit-params";
import { FLAGS } from "@/lib/flags";
import { PrimaryButton, SecondaryButton } from "@/components/ui/PrimaryButton";

type Tool =
  | "crop"
  | "tone"
  | "fit"
  | "layers"
  | "mask"
  | "blend"
  | "text"
  | "heal";

type HistoryEntry = {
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

export type PhotoEditorSavePayload = {
  edit_params: EditParams;
  crop_data: CropData;
  rotation: number;
  filter_data: EditParams;
  /** Local edited preview data URL (pre-upload path) */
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
  /** Optional slot aspect for fit-to-slot (width/height) */
  slotFrame?: { widthPct: number; heightPct: number };
  mobileLite?: boolean;
  onClose: () => void;
  onSave: (payload: PhotoEditorSavePayload) => Promise<void> | void;
}) {
  const [tool, setTool] = useState<Tool>("tone");
  const [edit, setEdit] = useState<EditParams>({ ...DEFAULT_TONE, ...(initialEdit || {}) });
  const [crop, setCrop] = useState<CropData>(
    initialCrop || { x: 0, y: 0, width: 100, height: 100, straighten: 0 }
  );
  const [rotation, setRotation] = useState(initialRotation);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [textDraft, setTextDraft] = useState("Album title");
  const [healRadius, setHealRadius] = useState(24);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [imgReady, setImgReady] = useState(false);

  useEffect(() => {
    if (!open) return;
    setEdit({ ...DEFAULT_TONE, ...(initialEdit || {}) });
    setCrop(initialCrop || { x: 0, y: 0, width: 100, height: 100, straighten: 0 });
    setRotation(initialRotation);
    setHistory([]);
    setError("");
    setImgReady(false);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      imgRef.current = img;
      setImgReady(true);
    };
    img.onerror = () => setError("Could not load image preview");
    img.src = imageUrl;
  }, [open, imageUrl, initialEdit, initialCrop, initialRotation]);

  const pushHistory = useCallback(() => {
    setHistory((h) => [...h.slice(-29), { edit, crop, rotation }]);
  }, [edit, crop, rotation]);

  const undo = () => {
    setHistory((h) => {
      if (!h.length) return h;
      const prev = h[h.length - 1]!;
      setEdit(prev.edit);
      setCrop(prev.crop);
      setRotation(prev.rotation);
      return h.slice(0, -1);
    });
  };

  const reset = () => {
    pushHistory();
    setEdit({ ...DEFAULT_TONE, fitMode: "cover", zoom: 1, panX: 0, panY: 0 });
    setCrop({ x: 0, y: 0, width: 100, height: 100, straighten: 0 });
    setRotation(0);
  };

  const cssFilter = useMemo(() => toneToCssFilter(edit), [edit]);
  const transform = useMemo(() => {
    const flipH = edit.flipH ? "scaleX(-1)" : "";
    const flipV = edit.flipV ? "scaleY(-1)" : "";
    const rot = `rotate(${rotation + (crop.straighten || 0)}deg)`;
    const zoom = `scale(${edit.zoom ?? 1})`;
    const pan = `translate(${edit.panX ?? 0}%, ${edit.panY ?? 0}%)`;
    return [pan, rot, zoom, flipH, flipV].filter(Boolean).join(" ");
  }, [edit, rotation, crop.straighten]);

  const slotAspect = slotFrame
    ? Math.max(0.2, (slotFrame.widthPct || 30) / Math.max(1, slotFrame.heightPct || 30))
    : 4 / 3;

  const applyHealAt = (clientX: number, clientY: number, el: HTMLDivElement) => {
    if (tool !== "heal") return;
    pushHistory();
    const rect = el.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 100;
    const y = ((clientY - rect.top) / rect.height) * 100;
    const stroke: HealStroke = {
      id: `heal-${Date.now()}`,
      x,
      y,
      radius: healRadius,
    };
    setEdit((e) => ({ ...e, healStrokes: [...(e.healStrokes || []), stroke] }));
  };

  const addTextLayer = () => {
    pushHistory();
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
    setEdit((e) => ({
      ...e,
      textOverlays: [...(e.textOverlays || []), overlay],
      layers: [...(e.layers || []), layer],
    }));
  };

  const addOverlayLayer = () => {
    pushHistory();
    const id = `ly-${Date.now()}`;
    const layer: LayerDef = {
      id,
      name: `Overlay ${(edit.layers?.length || 0) + 1}`,
      type: "overlay",
      opacity: 0.35,
      visible: true,
      blendMode: "soft-light",
    };
    setEdit((e) => ({ ...e, layers: [...(e.layers || []), layer] }));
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
    ctx.rotate(((rotation + (crop.straighten || 0)) * Math.PI) / 180);
    if (edit.flipH) ctx.scale(-1, 1);
    if (edit.flipV) ctx.scale(1, -1);
    const z = edit.zoom ?? 1;
    ctx.scale(z, z);
    ctx.filter = cssFilter;
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();

    // Soft heal dabs (desaturate/blur approx)
    for (const s of edit.healStrokes || []) {
      const cx = (s.x / 100) * w;
      const cy = (s.y / 100) * h;
      const r = (s.radius / 100) * Math.min(w, h);
      const sample = ctx.getImageData(
        Math.max(0, cx - r),
        Math.max(0, cy - r * 2),
        Math.min(w, r * 2),
        Math.min(h, r * 2)
      );
      ctx.putImageData(sample, Math.max(0, cx - r), Math.max(0, cy - r));
    }

    // Text overlays
    for (const t of edit.textOverlays || []) {
      ctx.fillStyle = t.color;
      ctx.font = `${t.fontSize}px ${t.fontFamily}`;
      ctx.textAlign = "center";
      ctx.fillText(t.text, (t.x / 100) * w, (t.y / 100) * h);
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

  const tools: { id: Tool; label: string; wave: "A" | "B" }[] = [
    { id: "crop", label: "Crop", wave: "A" },
    { id: "tone", label: "Tone", wave: "A" },
    { id: "fit", label: "Slot fit", wave: "A" },
    { id: "layers", label: "Layers", wave: "B" },
    { id: "mask", label: "Masks", wave: "B" },
    { id: "blend", label: "Blend", wave: "B" },
    { id: "text", label: "Text", wave: "B" },
    { id: "heal", label: "Heal", wave: "B" },
  ];

  const visibleTools = tools.filter((t) => t.wave === "A" || (FLAGS.EDITOR_WAVE_B && !mobileLite));

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-950/70 p-0 sm:items-center sm:p-4">
      <div className="flex max-h-[100dvh] w-full max-w-5xl flex-col overflow-hidden rounded-t-2xl bg-[var(--card)] shadow-2xl sm:max-h-[92vh] sm:rounded-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--card-border)] px-4 py-3 sm:px-5">
          <div>
            <h2 className="font-heading text-lg font-bold sm:text-xl">{title}</h2>
            <p className="text-xs text-slate-500">
              Undo history · export-safe tone · {mobileLite ? "mobile lite tools" : "desktop toolset"}
            </p>
          </div>
          <div className="flex gap-2">
            <SecondaryButton onClick={undo} disabled={!history.length} className="!min-h-9 !px-3">
              Undo
            </SecondaryButton>
            <SecondaryButton onClick={reset} className="!min-h-9 !px-3">
              Reset
            </SecondaryButton>
          </div>
        </div>

        <div className="grid min-h-0 flex-1 gap-0 lg:grid-cols-[1fr_280px]">
          <div className="flex min-h-[240px] flex-col bg-slate-900/95 p-3 sm:p-4">
            <div
              className="relative mx-auto flex w-full max-w-3xl flex-1 items-center justify-center overflow-hidden rounded-xl"
              style={{ aspectRatio: String(slotAspect) }}
              onClick={(e) => applyHealAt(e.clientX, e.clientY, e.currentTarget)}
            >
              {!imgReady && !error && (
                <p className="text-sm text-slate-300">Loading image…</p>
              )}
              {imgReady && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={imageUrl}
                  alt="Edit preview"
                  className="max-h-full max-w-full object-contain transition duration-200"
                  style={{
                    filter: cssFilter,
                    transform,
                    clipPath: `inset(${crop.y}% ${100 - crop.x - crop.width}% ${100 - crop.y - crop.height}% ${crop.x}%)`,
                  }}
                />
              )}
              {(edit.healStrokes || []).map((s) => (
                <span
                  key={s.id}
                  className="pointer-events-none absolute rounded-full border border-teal-300/60 bg-teal-200/20"
                  style={{
                    left: `${s.x}%`,
                    top: `${s.y}%`,
                    width: s.radius,
                    height: s.radius,
                    transform: "translate(-50%, -50%)",
                  }}
                />
              ))}
              {(edit.textOverlays || []).map((t) => (
                <span
                  key={t.id}
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 font-heading text-white drop-shadow"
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
              {edit.mask?.enabled && (
                <div
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 to-transparent"
                  style={{ opacity: edit.mask.feather }}
                />
              )}
            </div>
            <canvas ref={canvasRef} className="hidden" />
          </div>

          <aside className="flex max-h-[46vh] flex-col border-t border-[var(--card-border)] lg:max-h-none lg:border-l lg:border-t-0">
            <div className="flex gap-1 overflow-x-auto border-b border-[var(--card-border)] p-2">
              {visibleTools.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTool(t.id)}
                  className={`min-h-9 shrink-0 rounded-lg px-3 text-xs font-semibold transition ${
                    tool === t.id
                      ? "bg-teal-600 text-white"
                      : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4 text-sm">
              {tool === "crop" && (
                <>
                  <Slider
                    label="Straighten"
                    value={crop.straighten || 0}
                    min={-45}
                    max={45}
                    onChange={(v) => {
                      pushHistory();
                      setCrop((c) => ({ ...c, straighten: v }));
                    }}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <SecondaryButton
                      onClick={() => {
                        pushHistory();
                        setRotation((r) => (r + 90) % 360);
                      }}
                    >
                      Rotate 90°
                    </SecondaryButton>
                    <SecondaryButton
                      onClick={() => {
                        pushHistory();
                        setEdit((e) => ({ ...e, flipH: !e.flipH }));
                      }}
                    >
                      Flip H
                    </SecondaryButton>
                    <SecondaryButton
                      onClick={() => {
                        pushHistory();
                        setEdit((e) => ({ ...e, flipV: !e.flipV }));
                      }}
                    >
                      Flip V
                    </SecondaryButton>
                  </div>
                  <Slider
                    label="Crop X%"
                    value={crop.x}
                    min={0}
                    max={40}
                    onChange={(v) => {
                      pushHistory();
                      setCrop((c) => ({ ...c, x: v, width: Math.min(100 - v, c.width) }));
                    }}
                  />
                  <Slider
                    label="Crop Y%"
                    value={crop.y}
                    min={0}
                    max={40}
                    onChange={(v) => {
                      pushHistory();
                      setCrop((c) => ({ ...c, y: v, height: Math.min(100 - v, c.height) }));
                    }}
                  />
                </>
              )}

              {tool === "tone" && (
                <>
                  {(
                    [
                      ["exposure", "Exposure"],
                      ["brightness", "Brightness"],
                      ["contrast", "Contrast"],
                      ["highlights", "Highlights"],
                      ["shadows", "Shadows"],
                      ["saturation", "Saturation"],
                      ["temperature", "Temperature"],
                      ["tint", "Tint"],
                      ["vignette", "Vignette"],
                    ] as const
                  ).map(([key, label]) => (
                    <Slider
                      key={key}
                      label={label}
                      value={(edit[key] as number) ?? 0}
                      min={-100}
                      max={100}
                      onChange={(v) => {
                        pushHistory();
                        setEdit((e) => ({ ...e, [key]: v }));
                      }}
                    />
                  ))}
                </>
              )}

              {tool === "fit" && (
                <>
                  <p className="text-slate-500">
                    Pan / zoom the face into the slot frame. Export uses fitMode + pan/zoom.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(["cover", "contain", "fill"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          pushHistory();
                          setEdit((e) => ({ ...e, fitMode: m }));
                        }}
                        className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                          (edit.fitMode || "cover") === m
                            ? "bg-teal-600 text-white"
                            : "bg-slate-100 dark:bg-slate-800"
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                  <Slider
                    label="Zoom"
                    value={Math.round(((edit.zoom ?? 1) - 0.5) * 100)}
                    min={0}
                    max={150}
                    onChange={(v) => {
                      pushHistory();
                      setEdit((e) => ({ ...e, zoom: 0.5 + v / 100 }));
                    }}
                  />
                  <Slider
                    label="Pan X"
                    value={edit.panX ?? 0}
                    min={-40}
                    max={40}
                    onChange={(v) => {
                      pushHistory();
                      setEdit((e) => ({ ...e, panX: v }));
                    }}
                  />
                  <Slider
                    label="Pan Y"
                    value={edit.panY ?? 0}
                    min={-40}
                    max={40}
                    onChange={(v) => {
                      pushHistory();
                      setEdit((e) => ({ ...e, panY: v }));
                    }}
                  />
                </>
              )}

              {tool === "layers" && (
                <>
                  <SecondaryButton onClick={addOverlayLayer}>Add overlay layer</SecondaryButton>
                  <ul className="space-y-2">
                    {(edit.layers || []).length === 0 && (
                      <li className="text-slate-500">No layers yet — add overlays or text.</li>
                    )}
                    {(edit.layers || []).map((ly, idx) => (
                      <li
                        key={ly.id}
                        className="rounded-lg border border-slate-200 p-2 dark:border-slate-700"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium">{ly.name}</span>
                          <button
                            type="button"
                            className="text-xs text-teal-600"
                            onClick={() => {
                              pushHistory();
                              setEdit((e) => ({
                                ...e,
                                layers: (e.layers || []).map((l) =>
                                  l.id === ly.id ? { ...l, visible: !l.visible } : l
                                ),
                              }));
                            }}
                          >
                            {ly.visible ? "Hide" : "Show"}
                          </button>
                        </div>
                        <Slider
                          label="Opacity"
                          value={Math.round(ly.opacity * 100)}
                          min={0}
                          max={100}
                          onChange={(v) => {
                            pushHistory();
                            setEdit((e) => ({
                              ...e,
                              layers: (e.layers || []).map((l) =>
                                l.id === ly.id ? { ...l, opacity: v / 100 } : l
                              ),
                            }));
                          }}
                        />
                        <div className="mt-1 flex gap-2">
                          <button
                            type="button"
                            className="text-xs underline"
                            onClick={() => {
                              if (idx === 0) return;
                              pushHistory();
                              setEdit((e) => {
                                const layers = [...(e.layers || [])];
                                const tmp = layers[idx - 1]!;
                                layers[idx - 1] = layers[idx]!;
                                layers[idx] = tmp;
                                return { ...e, layers };
                              });
                            }}
                          >
                            Up
                          </button>
                          <button
                            type="button"
                            className="text-xs underline"
                            onClick={() => {
                              pushHistory();
                              setEdit((e) => {
                                const layers = [...(e.layers || [])];
                                if (idx >= layers.length - 1) return e;
                                const tmp = layers[idx + 1]!;
                                layers[idx + 1] = layers[idx]!;
                                layers[idx] = tmp;
                                return { ...e, layers };
                              });
                            }}
                          >
                            Down
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              )}

              {tool === "mask" && (
                <>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={!!edit.mask?.enabled}
                      onChange={(e) => {
                        pushHistory();
                        setEdit((ed) => ({
                          ...ed,
                          mask: {
                            enabled: e.target.checked,
                            feather: ed.mask?.feather ?? 0.4,
                            path: ed.mask?.path,
                          },
                        }));
                      }}
                    />
                    Enable soft slot mask overlay
                  </label>
                  <Slider
                    label="Mask feather"
                    value={Math.round((edit.mask?.feather ?? 0.4) * 100)}
                    min={0}
                    max={100}
                    onChange={(v) => {
                      pushHistory();
                      setEdit((ed) => ({
                        ...ed,
                        mask: { enabled: true, feather: v / 100, path: ed.mask?.path },
                      }));
                    }}
                  />
                </>
              )}

              {tool === "blend" && (
                <>
                  <p className="text-slate-500">Blend mode for the top overlay layer.</p>
                  <select
                    className="w-full rounded-lg border border-slate-300 bg-transparent px-3 py-2 dark:border-slate-600"
                    value={(edit.layers || []).at(-1)?.blendMode || "normal"}
                    onChange={(e) => {
                      pushHistory();
                      const mode = e.target.value as BlendMode;
                      setEdit((ed) => {
                        const layers = [...(ed.layers || [])];
                        if (!layers.length) {
                          layers.push({
                            id: `ly-${Date.now()}`,
                            name: "Overlay",
                            type: "overlay",
                            opacity: 0.4,
                            visible: true,
                            blendMode: mode,
                          });
                        } else {
                          layers[layers.length - 1] = {
                            ...layers[layers.length - 1]!,
                            blendMode: mode,
                          };
                        }
                        return { ...ed, layers };
                      });
                    }}
                  >
                    {BLEND_MODES.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </>
              )}

              {tool === "text" && (
                <>
                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-slate-500">Caption</span>
                    <input
                      value={textDraft}
                      onChange={(e) => setTextDraft(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-transparent px-3 py-2 dark:border-slate-600"
                    />
                  </label>
                  <SecondaryButton onClick={addTextLayer}>Place text on photo</SecondaryButton>
                  <p className="text-xs text-slate-500">
                    Print-safe fonts: {PRINT_FONTS.join(", ")}
                  </p>
                </>
              )}

              {tool === "heal" && (
                <>
                  <p className="text-slate-500">Tap the preview to dab-remove spots (sensor dust / skin).</p>
                  <Slider label="Brush size" value={healRadius} min={8} max={64} onChange={setHealRadius} />
                  <SecondaryButton
                    onClick={() => {
                      pushHistory();
                      setEdit((e) => ({ ...e, healStrokes: [] }));
                    }}
                  >
                    Clear heals
                  </SecondaryButton>
                </>
              )}
            </div>
          </aside>
        </div>

        {error && (
          <div className="mx-4 mb-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="flex flex-col gap-2 border-t border-[var(--card-border)] p-4 sm:flex-row sm:justify-end">
          <SecondaryButton onClick={onClose} disabled={saving}>
            Cancel
          </SecondaryButton>
          <PrimaryButton onClick={handleSave} disabled={saving || !imgReady}>
            {saving ? "Saving…" : "Save edits"}
          </PrimaryButton>
        </div>
      </div>
    </div>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 flex justify-between text-xs font-medium text-slate-500">
        <span>{label}</span>
        <span>{value}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-teal-600"
      />
    </label>
  );
}

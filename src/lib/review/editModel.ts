/** Non-destructive review document. Numbers match the export keys where the print path reads them. */

export type PhotoEdit = {
  x: number;
  y: number;
  scale: number;
  rotate: number;
  flipX: boolean;
  flipY: boolean;
  exposure: number;
  contrast: number;
  highlights: number;
  shadows: number;
  temperature: number;
  tint: number;
  saturation: number;
  vibrance: number;
  bw: boolean;
  grayscale: boolean;
  sepia: boolean;
  duotone: boolean;
  warm: boolean;
  cool: boolean;
  sharpen: number;
  denoise: number;
  vignette: number;
  blur: number;
  grain: number;
  matte: boolean;
  curvesMid: number;
  levelsBlack: number;
  levelsWhite: number;
  levelsGamma: number;
  hue: number;
  hslSat: number;
  lightness: number;
  heal: Array<{ x: number; y: number; r: number; kind?: string }>;
};

export type FrameEdit = {
  x: number;
  y: number;
  w: number;
  h: number;
  radius: number;
  stroke: number;
  strokeColor: string;
  shadow: number;
  opacity: number;
  blend: string;
  rotate: number;
  z: number;
  locked: boolean;
};

export type BackgroundEdit = {
  color: string;
  gradient: string;
  texture: boolean;
  image: string;
  blur: number;
  opacity: number;
};

export type TextLayer = { id: string; text: string; x: number; y: number; size: number };

export type ReviewDoc = {
  photos: Record<string, PhotoEdit>;
  frames: Record<string, FrameEdit>;
  background: BackgroundEdit;
  texts: TextLayer[];
  notes: Record<string, string>;
};

export function defaultPhoto(): PhotoEdit {
  return {
    x: 0, y: 0, scale: 100, rotate: 0, flipX: false, flipY: false,
    exposure: 0, contrast: 1, highlights: 0, shadows: 0, temperature: 0, tint: 0,
    saturation: 1, vibrance: 0, bw: false, grayscale: false, sepia: false, duotone: false,
    warm: false, cool: false, sharpen: 0, denoise: 0, vignette: 0, blur: 0, grain: 0, matte: false,
    curvesMid: 1, levelsBlack: 0, levelsWhite: 1, levelsGamma: 1, hue: 0, hslSat: 1, lightness: 0,
    heal: [],
  };
}

export function defaultFrame(partial?: Partial<FrameEdit>): FrameEdit {
  return {
    x: 0, y: 0, w: 20, h: 20, radius: 0, stroke: 0, strokeColor: "#F6B93B",
    shadow: 0, opacity: 1, blend: "normal", rotate: 0, z: 0, locked: false,
    ...partial,
  };
}

export function defaultBackground(): BackgroundEdit {
  return { color: "#F3EEE6", gradient: "", texture: false, image: "", blur: 0, opacity: 1 };
}

/** Keys the print exporter already reads. Brightness 1, contrast 1, saturation 1 are neutral. */
export type RenderOp = {
  id?: string;
  scope: "photo" | "slot" | "background";
  op: string;
  params: Record<string, unknown>;
};

/** The same tokens the slot-rules treatment field stores, turned into render ops. */
export function treatmentOps(tokens: string[]): RenderOp[] {
  const ops: RenderOp[] = [];
  for (const token of tokens) {
    if (token === "black_and_white" || token === "grayscale") ops.push({ id: `treatment-${token}`, scope: "photo", op: "black_and_white", params: { style: "neutral" } });
    else if (token === "matte_bw") ops.push({ id: "treatment-matte_bw", scope: "photo", op: "black_and_white", params: { style: "matte" } });
    else if (token === "sepia") ops.push({ id: "treatment-sepia", scope: "photo", op: "tint", params: { mode: "sepia" } });
    else if (token === "duotone") ops.push({ id: "treatment-duotone", scope: "photo", op: "tint", params: { mode: "duotone", rgb: [40, 70, 120] } });
    else if (token === "tint") ops.push({ id: "treatment-tint", scope: "photo", op: "tint", params: { mode: "tint", rgb: [120, 80, 40] } });
    else if (token === "warm") ops.push({ id: "treatment-warm", scope: "photo", op: "white_balance", params: { temperature: 0.45 } });
    else if (token === "cool") ops.push({ id: "treatment-cool", scope: "photo", op: "white_balance", params: { temperature: -0.45 } });
    else if (token === "vignette") ops.push({ id: "treatment-vignette", scope: "photo", op: "vignette", params: { amount: 0.55 } });
    else if (token === "high_contrast") ops.push({ id: "treatment-high_contrast", scope: "photo", op: "contrast", params: { amount: 0.45 } });
    else if (token === "soft") ops.push({ id: "treatment-soft", scope: "photo", op: "contrast", params: { amount: -0.35 } });
  }
  return ops;
}

export function photoOps(photo: PhotoEdit, size?: { width: number; height: number }): RenderOp[] {
  const place = (value: number, length: number) =>
    size && value >= 0 && value <= 100 ? Math.round((value / 100) * length) : Math.round(value);
  const ops: RenderOp[] = [];
  if (photo.rotate || photo.flipX || photo.flipY) {
    ops.push({ scope: "photo", op: "transform", params: { rotate: photo.rotate, flip: photo.flipX ? "horizontal" : photo.flipY ? "vertical" : "none" } });
  }
  if (photo.exposure) ops.push({ scope: "photo", op: "exposure", params: { stops: clamp(photo.exposure, -3, 3) } });
  if (photo.contrast !== 1) ops.push({ scope: "photo", op: "contrast", params: { amount: clamp(photo.contrast - 1, -1, 1) } });
  if (photo.highlights) ops.push({ scope: "photo", op: "highlights", params: { amount: clamp(photo.highlights, -1, 1) } });
  if (photo.shadows) ops.push({ scope: "photo", op: "shadows", params: { amount: clamp(photo.shadows, -1, 1) } });
  if (photo.temperature || photo.tint) ops.push({ scope: "photo", op: "white_balance", params: { temperature: clamp(photo.temperature / 100, -1, 1) } });
  if (photo.saturation !== 1) ops.push({ scope: "photo", op: "saturation", params: { amount: clamp(photo.saturation - 1, -1, 1) } });
  if (photo.vibrance) ops.push({ scope: "photo", op: "vibrance", params: { amount: clamp(photo.vibrance, -1, 1) } });
  if (photo.bw || photo.grayscale) ops.push({ scope: "photo", op: "black_and_white", params: { style: "neutral" } });
  if (photo.sepia) ops.push({ scope: "photo", op: "tint", params: { mode: "sepia" } });
  if (photo.duotone) ops.push({ scope: "photo", op: "tint", params: { mode: "duotone", rgb: [40, 70, 120] } });
  if (photo.vignette) ops.push({ scope: "photo", op: "vignette", params: { amount: clamp(photo.vignette, 0, 1) } });
  if (photo.blur) ops.push({ scope: "photo", op: "blur", params: { radius: clamp(photo.blur, 0, 20) } });
  if (photo.sharpen) ops.push({ scope: "photo", op: "sharpen", params: { amount: clamp(photo.sharpen * 2, 0, 2), radius: 1 } });
  for (const dab of photo.heal) {
    const kind = dab.kind || "spot";
    const x = place(dab.x, size?.width || 0);
    const y = place(dab.y, size?.height || 0);
    if (kind === "spot") ops.push({ scope: "photo", op: "spot", params: { at: { x, y }, radius: dab.r } });
    else ops.push({ scope: "photo", op: kind === "clone" ? "clone" : "heal", params: { from: { x: Math.max(0, x - 28), y }, to: { x, y }, radius: dab.r } });
  }
  return ops;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function exportAdjustments(photo: PhotoEdit) {
  return {
    brightness: round(1 + photo.exposure),
    contrast: round(photo.contrast),
    saturation: round(photo.saturation),
    temperature: round(photo.temperature),
    shadows: round(photo.shadows),
    highlights: round(photo.highlights),
    vignette: round(photo.vignette),
  };
}

export function cssFilter(photo: PhotoEdit): string {
  const contrast = photo.contrast * (1 + photo.sharpen * 0.2) * (photo.curvesMid || 1) * (photo.matte ? 0.88 : 1);
  const saturate = photo.grayscale || photo.bw ? 0 : photo.saturation * photo.hslSat * (1 + photo.vibrance * 0.35);
  const hue = photo.hue + photo.temperature * 0.3 + photo.tint * 0.15 + (photo.warm ? 14 : 0) + (photo.cool ? -14 : 0) + (photo.duotone ? 18 : 0);
  const blur = photo.blur + photo.denoise * 0.35;
  const brightness = (1 + photo.exposure + photo.lightness) * (photo.levelsGamma || 1) * (1 - photo.levelsBlack * 0.4) * (photo.levelsWhite || 1);
  const parts = [
    `brightness(${round(brightness)})`,
    `contrast(${round(contrast)})`,
    `saturate(${round(saturate)})`,
  ];
  if (hue) parts.push(`hue-rotate(${round(hue)}deg)`);
  if (photo.sepia) parts.push("sepia(0.7)");
  if (photo.matte) parts.push("sepia(0.16)");
  if (blur > 0) parts.push(`blur(${round(blur)}px)`);
  return parts.join(" ");
}

export function applyNotes(photo: PhotoEdit, notes: string): PhotoEdit {
  const text = notes.toLowerCase();
  const next = { ...photo, heal: [...photo.heal] };
  if (text.includes("b&w") || text.includes("black and white")) next.bw = true;
  if (text.includes("grayscale") || text.includes("greyscale")) next.grayscale = true;
  if (text.includes("sepia")) next.sepia = true;
  if (text.includes("duotone") || text.includes("tint")) next.duotone = true;
  if (text.includes("warm")) next.warm = true;
  if (text.includes("cool")) next.cool = true;
  if (text.includes("vignette")) next.vignette = 0.45;
  if (text.includes("contrast")) next.contrast = 1.25;
  if (text.includes("matte")) {
    next.contrast = 0.92;
    next.shadows = 0.25;
  }
  return next;
}

export function addHeal(photo: PhotoEdit, dab: { x: number; y: number; r: number; kind?: string }): PhotoEdit {
  return { ...photo, heal: [...photo.heal, dab] };
}

export function snap(value: number, guides: number[], threshold = 1.5): { value: number; guide: number | null } {
  let best: number | null = null;
  let distance = threshold;
  for (const guide of guides) {
    const delta = Math.abs(value - guide);
    if (delta <= distance) {
      distance = delta;
      best = guide;
    }
  }
  return { value: best ?? value, guide: best };
}

export function alignFrames(frames: Record<string, FrameEdit>, ids: string[], mode: "left" | "right" | "top" | "bottom" | "center"): Record<string, FrameEdit> {
  const picked = ids.map((id) => frames[id]).filter((frame) => frame && !frame.locked);
  if (picked.length < 2) return frames;
  const left = Math.min(...picked.map((frame) => frame.x));
  const top = Math.min(...picked.map((frame) => frame.y));
  const right = Math.max(...picked.map((frame) => frame.x + frame.w));
  const bottom = Math.max(...picked.map((frame) => frame.y + frame.h));
  const next = { ...frames };
  for (const id of ids) {
    const frame = frames[id];
    if (!frame || frame.locked) continue;
    if (mode === "left") next[id] = { ...frame, x: left };
    if (mode === "right") next[id] = { ...frame, x: right - frame.w };
    if (mode === "top") next[id] = { ...frame, y: top };
    if (mode === "bottom") next[id] = { ...frame, y: bottom - frame.h };
    if (mode === "center") next[id] = { ...frame, x: (left + right) / 2 - frame.w / 2, y: (top + bottom) / 2 - frame.h / 2 };
  }
  return next;
}

export function distributeFrames(frames: Record<string, FrameEdit>, ids: string[], axis: "x" | "y"): Record<string, FrameEdit> {
  const open = ids.filter((id) => frames[id] && !frames[id].locked);
  if (open.length < 3) return frames;
  const sorted = [...open].sort((a, b) => (axis === "x" ? frames[a].x - frames[b].x : frames[a].y - frames[b].y));
  const first = frames[sorted[0]];
  const last = frames[sorted[sorted.length - 1]];
  const span = axis === "x" ? last.x - first.x : last.y - first.y;
  const step = span / (sorted.length - 1);
  const next = { ...frames };
  sorted.forEach((id, index) => {
    const frame = frames[id];
    next[id] = axis === "x" ? { ...frame, x: first.x + step * index } : { ...frame, y: first.y + step * index };
  });
  return next;
}

export class History {
  private stack: ReviewDoc[] = [];
  private index = -1;

  constructor(start: ReviewDoc) {
    this.stack = [clone(start)];
    this.index = 0;
  }

  current(): ReviewDoc {
    return clone(this.stack[this.index]);
  }

  push(next: ReviewDoc) {
    this.stack = this.stack.slice(0, this.index + 1);
    this.stack.push(clone(next));
    this.index = this.stack.length - 1;
  }

  undo(): ReviewDoc {
    this.index = Math.max(0, this.index - 1);
    return this.current();
  }

  redo(): ReviewDoc {
    this.index = Math.min(this.stack.length - 1, this.index + 1);
    return this.current();
  }

  /** Step straight to one entry of the history panel. */
  jump(index: number): ReviewDoc {
    this.index = Math.min(this.stack.length - 1, Math.max(0, index));
    return this.current();
  }

  get position() {
    return this.index;
  }

  get size() {
    return this.stack.length;
  }

  get canUndo() {
    return this.index > 0;
  }

  get canRedo() {
    return this.index < this.stack.length - 1;
  }
}

function round(value: number) {
  return Math.round(value * 1000) / 1000;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** Typed edit params consumed by AGI export (Wand) and the web editor. */

export type ToneParams = {
  brightness?: number;
  contrast?: number;
  exposure?: number;
  saturation?: number;
  temperature?: number;
  tint?: number;
  highlights?: number;
  shadows?: number;
  vignette?: number;
};

export type CurvesParams = {
  /** RGB master curve points 0–255; identity if unset */
  rgb?: Array<{ x: number; y: number }>;
  blacks?: number;
  whites?: number;
  gamma?: number;
};

export type CropData = {
  x: number;
  y: number;
  width: number;
  height: number;
  /** 0–360 straighten angle */
  straighten?: number;
};

export type LayerDef = {
  id: string;
  name: string;
  type: "image" | "text" | "adjust" | "overlay" | "mask";
  opacity: number;
  visible: boolean;
  locked?: boolean;
  blendMode: BlendMode;
  /** Linked raster mask strength 0–1 */
  maskOpacity?: number;
  maskEnabled?: boolean;
  /** Text content for type=text */
  text?: string;
  fontFamily?: string;
  fontSize?: number;
  color?: string;
};

export type MaskDef = {
  enabled: boolean;
  /** Softness 0–1 */
  feather: number;
  density?: number;
  invert?: boolean;
  /** Brush strokes serialized as percent coords */
  strokes?: MaskStroke[];
  path?: string;
};

export type MaskStroke = {
  id: string;
  points: Array<{ x: number; y: number }>;
  radius: number;
  erase?: boolean;
  hardness?: number;
};

export type HealStroke = {
  id: string;
  x: number;
  y: number;
  radius: number;
};

export type CloneStroke = {
  id: string;
  x: number;
  y: number;
  sourceX: number;
  sourceY: number;
  radius: number;
};

export type BlendMode =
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

export const BLEND_MODES: { value: BlendMode; label: string }[] = [
  { value: "normal", label: "Normal" },
  { value: "multiply", label: "Multiply" },
  { value: "screen", label: "Screen" },
  { value: "overlay", label: "Overlay" },
  { value: "soft-light", label: "Soft light" },
  { value: "hard-light", label: "Hard light" },
  { value: "darken", label: "Darken" },
  { value: "lighten", label: "Lighten" },
  { value: "color-dodge", label: "Color dodge" },
  { value: "color-burn", label: "Color burn" },
  { value: "difference", label: "Difference" },
];

export type EditParams = ToneParams & {
  flipH?: boolean;
  flipV?: boolean;
  fitMode?: "cover" | "contain" | "fill";
  panX?: number;
  panY?: number;
  zoom?: number;
  /** Degrees free-transform rotation beyond crop straighten */
  transformRotate?: number;
  transformScaleX?: number;
  transformScaleY?: number;
  skewX?: number;
  skewY?: number;
  curves?: CurvesParams;
  layers?: LayerDef[];
  mask?: MaskDef;
  healStrokes?: HealStroke[];
  cloneStrokes?: CloneStroke[];
  textOverlays?: Array<{
    id: string;
    text: string;
    x: number;
    y: number;
    fontFamily: string;
    fontSize: number;
    color: string;
  }>;
};

export const DEFAULT_TONE: Required<ToneParams> = {
  brightness: 0,
  contrast: 0,
  exposure: 0,
  saturation: 0,
  temperature: 0,
  tint: 0,
  highlights: 0,
  shadows: 0,
  vignette: 0,
};

export const DEFAULT_CURVES: Required<CurvesParams> = {
  rgb: [
    { x: 0, y: 0 },
    { x: 128, y: 128 },
    { x: 255, y: 255 },
  ],
  blacks: 0,
  whites: 0,
  gamma: 1,
};

export function toneToCssFilter(t: ToneParams, curves?: CurvesParams): string {
  const b = 1 + (t.brightness ?? 0) / 100 + (t.exposure ?? 0) / 200;
  const c = 1 + (t.contrast ?? 0) / 100;
  const s = 1 + (t.saturation ?? 0) / 100;
  const temp = t.temperature ?? 0;
  const hue = temp * 0.15 + (t.tint ?? 0) * 0.1;
  const gamma = curves?.gamma ?? 1;
  const contrastBoost = 1 + ((curves?.whites ?? 0) - (curves?.blacks ?? 0)) / 200;
  return `brightness(${b}) contrast(${c * contrastBoost}) saturate(${s}) hue-rotate(${hue}deg) ${
    gamma !== 1 ? "" : ""
  }`.trim();
}

export function blendToCanvasOp(mode: BlendMode): GlobalCompositeOperation {
  const map: Record<BlendMode, GlobalCompositeOperation> = {
    normal: "source-over",
    multiply: "multiply",
    screen: "screen",
    overlay: "overlay",
    "soft-light": "soft-light",
    "hard-light": "hard-light",
    darken: "darken",
    lighten: "lighten",
    "color-dodge": "color-dodge",
    "color-burn": "color-burn",
    difference: "difference",
  };
  return map[mode] ?? "source-over";
}

export function ensureBaseLayer(layers: LayerDef[] | undefined): LayerDef[] {
  if (layers?.some((l) => l.type === "image")) return layers;
  const base: LayerDef = {
    id: "base-image",
    name: "Background",
    type: "image",
    opacity: 1,
    visible: true,
    locked: true,
    blendMode: "normal",
    maskEnabled: false,
    maskOpacity: 1,
  };
  return [base, ...(layers || [])];
}

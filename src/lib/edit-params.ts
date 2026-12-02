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
  type: "image" | "text" | "adjust" | "overlay";
  opacity: number;
  visible: boolean;
  blendMode: BlendMode;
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
  /** Optional SVG path or brush strokes serialized */
  path?: string;
};

export type HealStroke = {
  id: string;
  x: number;
  y: number;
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
  layers?: LayerDef[];
  mask?: MaskDef;
  healStrokes?: HealStroke[];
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

export function toneToCssFilter(t: ToneParams): string {
  const b = 1 + (t.brightness ?? 0) / 100 + (t.exposure ?? 0) / 200;
  const c = 1 + (t.contrast ?? 0) / 100;
  const s = 1 + (t.saturation ?? 0) / 100;
  const temp = t.temperature ?? 0;
  const hue = temp * 0.15 + (t.tint ?? 0) * 0.1;
  return `brightness(${b}) contrast(${c}) saturate(${s}) hue-rotate(${hue}deg)`;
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

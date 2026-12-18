/** Template Creator document model: a layer stack in canvas pixels (300 dpi). */
export type LayerType = "slot" | "text" | "shape" | "background";
export type SlotShape = "rect" | "rounded" | "pill" | "ellipse";
export type Blend = "normal" | "multiply" | "screen" | "overlay" | "darken" | "lighten" | "soft-light";

export type Layer = {
  id: string;
  type: LayerType;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  flip_x: boolean;
  flip_y: boolean;
  opacity: number;
  blend: Blend;
  visible: boolean;
  locked: boolean;
  shape: SlotShape;
  radius: number;
  fill: string;
  gradient: { on: boolean; to: string; angle: number };
  stroke: string;
  stroke_width: number;
  shadow: boolean;
  text: string;
  font_family: string;
  font_size: number;
  font_weight: number;
  color: string;
  letter_spacing: number;
  align: "left" | "center" | "right";
  slot_info: { placing: string; rule: string; edit: string };
};

export type Design = {
  name: string;
  canvas: { width: number; height: number; dpi: number; background: string; bleed: number; safe: number };
  layers: Layer[];
};

export const SIZES: Record<string, { w: number; h: number }> = {
  "15x28": { w: 28, h: 15 },
  "12x36": { w: 36, h: 12 },
  "12x30": { w: 30, h: 12 },
  "12x24": { w: 24, h: 12 },
};

export const BLENDS: Blend[] = ["normal", "multiply", "screen", "overlay", "darken", "lighten", "soft-light"];
export const FONTS = ["Inter", "Georgia", "Playfair Display", "Cormorant Garamond", "Helvetica", "Times New Roman"];

let counter = 0;
export function uid() {
  counter += 1;
  return "l" + Date.now().toString(36) + counter.toString(36);
}

export function newDesign(size = "15x28"): Design {
  const s = SIZES[size] || SIZES["15x28"];
  return {
    name: "Untitled template",
    canvas: { width: s.w * 300, height: s.h * 300, dpi: 300, background: "#FFFFFF", bleed: 38, safe: 150 },
    layers: [],
  };
}

export function newLayer(type: LayerType, canvas: Design["canvas"], extra: Partial<Layer> = {}): Layer {
  const w = type === "background" ? canvas.width : type === "text" ? 2200 : 2000;
  const h = type === "background" ? canvas.height : type === "text" ? 360 : 1400;
  const x = type === "background" ? 0 : Math.round((canvas.width - w) / 2);
  const y = type === "background" ? 0 : Math.round((canvas.height - h) / 2);
  return {
    id: uid(),
    type,
    name: type === "slot" ? "Slot" : type === "text" ? "Text" : type === "background" ? "Background" : "Shape",
    x, y, w, h,
    rotation: 0,
    flip_x: false,
    flip_y: false,
    opacity: 1,
    blend: "normal",
    visible: true,
    locked: false,
    shape: "rect",
    radius: 120,
    fill: type === "background" ? "#F4F1EC" : type === "shape" ? "#D9D4CB" : "#8A8A8A",
    gradient: { on: false, to: "#FFFFFF", angle: 90 },
    stroke: "#FFFFFF",
    stroke_width: type === "slot" ? 0 : 0,
    shadow: false,
    text: "Title",
    font_family: "Playfair Display",
    font_size: 240,
    font_weight: 400,
    color: "#1F1E1C",
    letter_spacing: 0,
    align: "left",
    slot_info: { placing: "", rule: "", edit: "natural" },
    ...extra,
  };
}

/** A simple starting spread: paper, a large left slot, two right slots, a pill row and a title. */
export function starterDesign(size = "15x28"): Design {
  const d = newDesign(size);
  const c = d.canvas;
  const L = (type: LayerType, extra: Partial<Layer>) => newLayer(type, c, extra);
  d.layers = [
    L("background", { name: "Paper", fill: "#F7F4EF" }),
    L("slot", { name: "Hero", x: 300, y: 300, w: 3600, h: 3900, shape: "rounded", radius: 60, slot_info: { placing: "couple (half body)", rule: "bride+groom(2)", edit: "natural" } }),
    L("slot", { name: "Detail 1", x: 4500, y: 300, w: 1650, h: 2250, slot_info: { placing: "bride (close)", rule: "bride(1)", edit: "warm tone" } }),
    L("slot", { name: "Detail 2", x: 6450, y: 300, w: 1650, h: 2250, slot_info: { placing: "groom (close)", rule: "groom(1)", edit: "warm tone" } }),
    L("slot", { name: "Pill 1", x: 4500, y: 2850, w: 3600, h: 420, shape: "pill", slot_info: { placing: "family group (wide)", rule: "fam(3+)", edit: "natural" } }),
    L("slot", { name: "Pill 2", x: 4500, y: 3420, w: 3600, h: 420, shape: "pill", slot_info: { placing: "friends group (wide)", rule: "frd(3+)", edit: "natural" } }),
    L("text", { name: "Title", x: 4500, y: 3930, w: 3600, h: 300, text: "Together forever", font_size: 200 }),
  ];
  return d;
}

/** Non-destructive photo adjustments, previewed with one SVG filter chain. */
export type Adjust = {
  exposure: number; brightness: number; contrast: number; highlights: number; shadows: number; whites: number; blacks: number;
  saturation: number; vibrance: number; temperature: number; tint: number; red: number; green: number; blue: number;
  sharpen: number; blur: number; vignette: number; opacity: number; blend: string; preset: string;
};
export type Transform = { x: number; y: number; scale: number; rotation: number; flip_x: boolean; flip_y: boolean };

export const ZERO_ADJUST: Adjust = {
  exposure: 0, brightness: 0, contrast: 0, highlights: 0, shadows: 0, whites: 0, blacks: 0,
  saturation: 0, vibrance: 0, temperature: 0, tint: 0, red: 0, green: 0, blue: 0,
  sharpen: 0, blur: 0, vignette: 0, opacity: 100, blend: "normal", preset: "natural",
};
export const FIT: Transform = { x: 0, y: 0, scale: 1, rotation: 0, flip_x: false, flip_y: false };

export const PRESETS: Array<{ id: string; label: string; adjust: Partial<Adjust> }> = [
  { id: "natural", label: "Natural", adjust: {} },
  { id: "warm", label: "Warm", adjust: { temperature: 30, vibrance: 10 } },
  { id: "cool", label: "Cool", adjust: { temperature: -28, tint: -4 } },
  { id: "cinematic", label: "Cinematic", adjust: { contrast: 18, saturation: -12, temperature: 12, shadows: 10, blacks: -8, vignette: 25 } },
  { id: "bw", label: "B&W", adjust: { contrast: 12 } },
  { id: "sepia", label: "Sepia", adjust: { contrast: 6 } },
];

export const GROUPS: Array<{ title: string; keys: Array<[keyof Adjust, string, number, number]> }> = [
  { title: "Light & tone", keys: [["exposure", "Exposure", -100, 100], ["brightness", "Brightness", -100, 100], ["contrast", "Contrast", -100, 100], ["highlights", "Highlights", -100, 100], ["shadows", "Shadows", -100, 100], ["whites", "Whites", -100, 100], ["blacks", "Blacks", -100, 100]] },
  { title: "Colour & RGB", keys: [["saturation", "Saturation", -100, 100], ["vibrance", "Vibrance", -100, 100], ["temperature", "Temperature", -100, 100], ["tint", "Tint", -100, 100], ["red", "Red", -100, 100], ["green", "Green", -100, 100], ["blue", "Blue", -100, 100]] },
  { title: "Detail & effects", keys: [["sharpen", "Sharpen", 0, 100], ["blur", "Blur", 0, 100], ["vignette", "Vignette", 0, 100], ["opacity", "Opacity", 0, 100]] },
];

function curve(a: Adjust): string {
  const out: string[] = [];
  for (let i = 0; i <= 16; i += 1) {
    const v = i / 16;
    let y = v;
    y += (a.shadows / 100) * 0.5 * v * (1 - v) * (1 - v) * 2;
    y += (a.highlights / 100) * 0.5 * v * v * (1 - v) * 2;
    y += (a.whites / 100) * 0.25 * v * v * v;
    y += (a.blacks / 100) * 0.25 * (1 - v) * (1 - v) * (1 - v);
    out.push(Math.max(0, Math.min(1, y)).toFixed(4));
  }
  return out.join(" ");
}

/** Values for the SVG filter primitives. */
export function filterParts(a: Adjust) {
  const gain = Math.pow(2, a.exposure / 100);
  const slope = (1 + a.contrast / 100) * gain;
  const intercept = 0.5 * (1 - (1 + a.contrast / 100)) + a.brightness / 250;
  const r = slope * (1 + a.temperature / 400 + a.red / 200);
  const g = slope * (1 + a.tint / 400 + a.green / 200);
  const b = slope * (1 - a.temperature / 400 + a.blue / 200);
  let sat = Math.max(0, 1 + a.saturation / 100 + a.vibrance / 200);
  if (a.preset === "bw" || a.preset === "sepia") sat = 0;
  const sepia = a.preset === "sepia"
    ? "0.393 0.769 0.189 0 0 0.349 0.686 0.168 0 0 0.272 0.534 0.131 0 0 0 0 0 1 0"
    : "1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 1 0";
  const k = a.sharpen / 100;
  const kernel = `0 ${-k} 0 ${-k} ${1 + 4 * k} ${-k} 0 ${-k} 0`;
  return { r, g, b, intercept, table: curve(a), sat, sepia, kernel, blur: (a.blur / 100) * 6 };
}

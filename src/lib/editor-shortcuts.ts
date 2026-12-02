/** Photoshop-inspired keyboard shortcuts for AGI editors. */

export type EditorToolId =
  | "move"
  | "crop"
  | "transform"
  | "brush"
  | "heal"
  | "clone"
  | "tone"
  | "curves"
  | "text"
  | "mask"
  | "hand"
  | "zoom"
  | "fit"
  | "layers"
  | "blend";

export const TOOL_SHORTCUTS: Record<string, EditorToolId> = {
  v: "move",
  c: "crop",
  t: "transform",
  b: "brush",
  j: "heal",
  s: "clone",
  u: "tone",
  m: "mask",
  i: "text",
  h: "hand",
  z: "zoom",
  f: "fit",
  y: "curves",
  l: "layers",
};

export const SHORTCUT_HELP: { keys: string; action: string }[] = [
  { keys: "V", action: "Move / pan content" },
  { keys: "C", action: "Crop" },
  { keys: "T", action: "Free transform" },
  { keys: "B", action: "Mask brush" },
  { keys: "J", action: "Spot heal" },
  { keys: "S", action: "Clone stamp" },
  { keys: "U", action: "Tone adjustments" },
  { keys: "Y", action: "Curves / levels" },
  { keys: "M", action: "Layer mask" },
  { keys: "I", action: "Text" },
  { keys: "H", action: "Hand tool" },
  { keys: "Z", action: "Zoom" },
  { keys: "F", action: "Slot fit" },
  { keys: "L", action: "Layers panel focus" },
  { keys: "Ctrl/⌘ Z", action: "Undo" },
  { keys: "Ctrl/⌘ Shift Z", action: "Redo" },
  { keys: "[ / ]", action: "Brush size − / +" },
  { keys: "X", action: "Swap mask paint / erase" },
  { keys: "0", action: "Fit canvas" },
  { keys: "Esc", action: "Cancel / close" },
];

export function matchToolShortcut(key: string): EditorToolId | null {
  const k = key.toLowerCase();
  return TOOL_SHORTCUTS[k] ?? null;
}

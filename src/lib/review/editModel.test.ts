import assert from "node:assert/strict";
import test from "node:test";
import {
  History,
  addHeal,
  alignFrames,
  applyNotes,
  photoOps,
  treatmentOps,
  cssFilter,
  defaultFrame,
  defaultPhoto,
  distributeFrames,
  exportAdjustments,
  snap,
} from "./editModel.ts";

test("neutral photo maps to the export keys the print path reads", () => {
  const keys = exportAdjustments(defaultPhoto());
  assert.deepEqual(keys, {
    brightness: 1,
    contrast: 1,
    saturation: 1,
    temperature: 0,
    shadows: 0,
    highlights: 0,
    vignette: 0,
  });
  assert.match(cssFilter(defaultPhoto()), /brightness\(1\)/);
  assert.match(cssFilter(defaultPhoto()), /saturate\(1\)/);
});

test("exposure and black and white change the preview filter", () => {
  const photo = { ...defaultPhoto(), exposure: 0.2, bw: true };
  const filter = cssFilter(photo);
  assert.match(filter, /brightness\(1\.2\)/);
  assert.match(filter, /saturate\(0\)/);
  assert.equal(exportAdjustments(photo).brightness, 1.2);
});

test("treatment notes turn on the named look and reset clears them", () => {
  const treated = applyNotes(defaultPhoto(), "Matte B&W, vignette, warm");
  assert.equal(treated.bw, true);
  assert.equal(treated.warm, true);
  assert.equal(treated.vignette, 0.45);
  assert.equal(treated.contrast, 0.92);
  const cleared = defaultPhoto();
  assert.equal(cleared.bw, false);
  assert.equal(cleared.vignette, 0);
});

test("treatment tokens become the shared render ops", () => {
  const ops = treatmentOps(["sepia", "vignette"]);
  assert.equal(ops[0].op, "tint");
  assert.equal(ops[0].params.mode, "sepia");
  assert.equal(ops[1].op, "vignette");
  const fromPhoto = photoOps({ ...defaultPhoto(), exposure: 0.5, bw: true });
  assert.equal(fromPhoto.find((op) => op.op === "exposure")?.params.stops, 0.5);
  assert.equal(fromPhoto.find((op) => op.op === "black_and_white")?.params.style, "neutral");
});

test("spot heal appends a dab without dropping the earlier ones", () => {
  const once = addHeal(defaultPhoto(), { x: 10, y: 12, r: 4 });
  const twice = addHeal(once, { x: 20, y: 22, r: 6 });
  assert.equal(twice.heal.length, 2);
  assert.equal(twice.heal[0].r, 4);
});

test("undo and redo restore the document", () => {
  const start = { photos: { a: defaultPhoto() }, frames: {}, background: { color: "#fff", gradient: "", texture: false, image: "", blur: 0, opacity: 1 }, texts: [], notes: {} };
  const history = new History(start);
  const next = { ...start, photos: { a: { ...defaultPhoto(), exposure: 0.4 } } };
  history.push(next);
  assert.equal(history.undo().photos.a.exposure, 0);
  assert.equal(history.redo().photos.a.exposure, 0.4);
  assert.equal(history.canUndo, true);
});

test("align, distribute, and snap", () => {
  const frames = {
    a: defaultFrame({ x: 10, y: 5, w: 10, h: 10 }),
    b: defaultFrame({ x: 40, y: 30, w: 10, h: 10 }),
    c: defaultFrame({ x: 70, y: 80, w: 10, h: 10, locked: true }),
  };
  const aligned = alignFrames(frames, ["a", "b", "c"], "left");
  assert.equal(aligned.a.x, 10);
  assert.equal(aligned.b.x, 10);
  assert.equal(aligned.c.x, 70);
  const spread = distributeFrames(frames, ["a", "b", "c"], "x");
  assert.equal(spread.c.x, 70);
  assert.equal(snap(49.4, [0, 50, 100]).value, 50);
  assert.equal(snap(10, [0, 50]).guide, null);
});

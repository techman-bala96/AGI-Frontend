# Final human review editor

The review editor is the template step. Automatic placement and the slot treatment notes are already done. This screen is where a person finishes the spread without destroying the original file.

## UX

The page stays inside the 11-step studio. At 1440 the tools sit on the left, the spread in the centre, and the layers plus the active tool on the right. At 390 the spread is first, the tools are one horizontal row, and the controls sit under the spread so the Next bar does not cover the sheet.

Selecting a slot shows its photo, or an empty window if none is placed. A treatment that arrived from slot rules (`edit_notes`) is shown as applied. It can be edited and reverted without touching the rule.

Tools, in the order the rail lists them:

- Photo: move, scale, rotate, flip, crop (the same move and scale), exposure, contrast, highlights, shadows, white balance, saturation, vibrance, curves, levels, HSL, black and white, grayscale, sepia, duotone, warm, cool, sharpen, denoise, vignette, blur, spot heal, before/after, reset.
- Slot: move, resize, corner radius, stroke, shadow, opacity, blend mode, rotate, z-order, lock, align, distribute, snap, swap.
- Background: colour, gradient, texture, image, blur, opacity.
- Layers, undo/redo, zoom and pan, text when the template has a line of type or the person adds one.

Keyboard: arrows nudge, `[` `]` change z-order, Ctrl/Cmd+Z undoes, Shift+Ctrl/Cmd+Z redoes, `0` resets zoom.

## Component architecture

- `src/lib/review/editModel.ts` holds the document, history, alignment, snapping, and the map onto the export keys. It does not touch the DOM.
- `src/components/review/ReviewStudio.tsx` is the screen. It reads proxy image URLs, draws the spread, and writes `edit_params`, `crop_data`, and `rotation` through the existing slot assignment call.
- `src/app/template-editor/page.tsx` keeps the studio shell and the quality-gate panel, and mounts the studio.

The document stored on a slot:

```json
{
  "brightness": 1,
  "contrast": 1,
  "saturation": 1,
  "temperature": 0,
  "shadows": 0,
  "highlights": 0,
  "vignette": 0,
  "review": { "photo": {}, "frame": {}, "texts": [], "background": {} }
}
```

The op list is the one in AGI-Backend `docs/render-op-schema.md`. Slot treatment is the `treatment` list on slot rules (`docs/slot-treatment-and-review-plan.md`). The browser sends that list to `POST /api/v1/render?target=preview` and stores the same ops with `PUT /api/v1/albums/{id}/edits`. Crop position and scale stay in `crop_data`. Rotation stays on the slot column.

## Performance

The browser never decodes a print-size TIFF. It uses the slot preview URL, or a file the person drops, and draws that proxy. Filters are CSS on the proxy, so a slider does not walk pixels. Spot heal stores a few dabs and paints them on a canvas the size of the proxy, only for the active photo. History stores JSON documents, not bitmaps. Slider changes are applied on the animation frame and saved after a short pause.

## Test plan

- Unit tests in `src/lib/review/editModel.test.ts` cover history, align, snap, the export-key map, treatment notes, and reset. Run with `node --experimental-strip-types`.
- Browser: one pass at 1440 and one at 390. Each tool changes something visible. Stills cover the empty slot rule, a saved vilakku detail, a problem sentence, export, and each review tool group. A short recording at each width walks the tools.

## Honest limit

Export today applies brightness, contrast, saturation, and temperature, and stores shadows, highlights, and vignette. Slot shape, blend, text, heal, curves, and the rest are kept in `review` and shown in the browser. They are not yet read by the print renderer, so those parts of the preview are not the print file.

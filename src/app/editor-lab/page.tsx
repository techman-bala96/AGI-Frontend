"use client";

import { useMemo, useState } from "react";
import { BrandLockup } from "@/components/brand/BrandMark";
import {
  PhotoEditorModal,
  type PhotoEditorSavePayload,
} from "@/components/editor/PhotoEditorModal";
import {
  TemplateEditorWorkspace,
  type TemplateSlotLayer,
} from "@/components/editor/TemplateEditorWorkspace";

const DEMO_IMAGE =
  "data:image/svg+xml," +
  encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0f766e"/>
      <stop offset="50%" stop-color="#134e4a"/>
      <stop offset="100%" stop-color="#1e293b"/>
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#g)"/>
  <circle cx="420" cy="320" r="120" fill="#fcd34d" opacity="0.85"/>
  <circle cx="780" cy="480" r="160" fill="#5eead4" opacity="0.35"/>
  <text x="50%" y="52%" text-anchor="middle" fill="#ecfdf5" font-family="Georgia, serif" font-size="42">Demo portrait</text>
</svg>`);

export default function EditorLabPage() {
  const [photoOpen, setPhotoOpen] = useState(true);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [lastSave, setLastSave] = useState("");

  const slots: TemplateSlotLayer[] = useMemo(
    () => [
      {
        id: "s1",
        name: "slot-bride",
        x: 6,
        y: 10,
        width: 40,
        height: 70,
        zIndex: 1,
        opacity: 1,
        visible: true,
        blendMode: "normal",
        instruction: "Bride close-up, soft smile",
        previewUrl: DEMO_IMAGE,
      },
      {
        id: "s2",
        name: "slot-groom",
        x: 52,
        y: 12,
        width: 40,
        height: 66,
        zIndex: 2,
        opacity: 1,
        visible: true,
        blendMode: "normal",
        instruction: "Groom three-quarter",
        previewUrl: DEMO_IMAGE,
      },
    ],
    []
  );

  return (
    <div className="min-h-screen bg-[#0b1220] px-4 py-8 text-zinc-100">
      <div className="mx-auto max-w-3xl space-y-6">
        <BrandLockup inverted markSize={48} />
        <p className="text-sm text-zinc-400">
          Lab surface for Photoshop-class editors. Brand mark is locked Logo C (mandala-spread)
          with the full product name Album Generation Intelligence.
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold"
            onClick={() => setPhotoOpen(true)}
          >
            Open photo editor
          </button>
          <button
            type="button"
            className="rounded-lg bg-zinc-800 px-4 py-2 text-sm font-semibold"
            onClick={() => setTemplateOpen(true)}
          >
            Open template editor
          </button>
        </div>
        {lastSave && <p className="text-xs text-teal-300">{lastSave}</p>}
      </div>

      <PhotoEditorModal
        open={photoOpen}
        title="Photo editor · demo"
        imageUrl={DEMO_IMAGE}
        onClose={() => setPhotoOpen(false)}
        onSave={async (payload: PhotoEditorSavePayload) => {
          setLastSave(
            `Saved photo edits · tone exposure=${payload.edit_params.exposure ?? 0} · layers=${
              payload.edit_params.layers?.length ?? 0
            }`
          );
        }}
      />

      <TemplateEditorWorkspace
        open={templateOpen}
        title="Template editor · demo gambit"
        aspect={15 / 10}
        initialSlots={slots}
        onClose={() => setTemplateOpen(false)}
        onSave={async () => setLastSave("Saved template layout")}
        onEditPhoto={() => {
          setTemplateOpen(false);
          setPhotoOpen(true);
        }}
      />
    </div>
  );
}

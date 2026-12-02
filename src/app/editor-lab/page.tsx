"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BrandLockup, BRAND_NAME } from "@/components/brand/BrandMark";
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
      <stop offset="0%" stop-color="#3a2a22"/>
      <stop offset="50%" stop-color="#1a1418"/>
      <stop offset="100%" stop-color="#0e1014"/>
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#g)"/>
  <circle cx="420" cy="320" r="120" fill="#c4a35a" opacity="0.85"/>
  <circle cx="780" cy="480" r="160" fill="#5eead4" opacity="0.25"/>
  <text x="50%" y="52%" text-anchor="middle" fill="#f4efe6" font-family="Georgia, serif" font-size="42">Demo portrait</text>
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
    <div className="min-h-screen bg-[#1e1e1e] px-4 py-8 text-[#e8e6e3]">
      <div className="mx-auto max-w-3xl space-y-6">
        <BrandLockup inverted markSize={48} />
        <p className="text-sm text-white/55">
          Unified Photoshop-class shell for photo and template editors — same chrome, same{" "}
          {BRAND_NAME} mark.
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className="rounded-lg bg-[var(--browse-ember)] px-4 py-2 text-sm font-semibold text-black"
            onClick={() => setPhotoOpen(true)}
          >
            Open photo editor
          </button>
          <button
            type="button"
            className="rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold"
            onClick={() => setTemplateOpen(true)}
          >
            Open template editor
          </button>
          <Link href="/editor" className="rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold">
            Studio /editor
          </Link>
          <Link
            href="/template-editor"
            className="rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold"
          >
            Studio /template-editor
          </Link>
        </div>
        {lastSave && <p className="text-xs text-[var(--browse-ember)]">{lastSave}</p>}
      </div>

      <PhotoEditorModal
        open={photoOpen}
        title="Photo editor · demo"
        imageUrl={DEMO_IMAGE}
        onClose={() => setPhotoOpen(false)}
        onSave={async (payload: PhotoEditorSavePayload) => {
          setLastSave(
            `Saved photo edits · layers=${payload.edit_params.layers?.length ?? 0}`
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

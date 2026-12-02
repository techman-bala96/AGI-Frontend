"use client";

import { useState } from "react";
import Link from "next/link";
import { BrandLockup, BRAND_NAME } from "@/components/browse/BrandMark";
import {
  PhotoEditorModal,
  type PhotoEditorSavePayload,
} from "@/components/editor/PhotoEditorModal";
import { TemplateEditorWorkspace, type TemplateSlotLayer } from "@/components/editor/TemplateEditorWorkspace";

export default function EditorLabPage() {
  const [photoOpen, setPhotoOpen] = useState(true);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [msg, setMsg] = useState("");

  const slots: TemplateSlotLayer[] = [
    {
      id: "bride",
      name: "Rectangle Frame Bride",
      x: 4,
      y: 10,
      width: 28,
      height: 78,
      zIndex: 1,
      opacity: 1,
      visible: true,
      blendMode: "normal",
    },
  ];

  return (
    <div className="min-h-screen bg-[#0e0e0e] px-4 py-8 text-[#f4efe6]">
      <div className="mx-auto max-w-3xl space-y-5">
        <BrandLockup />
        <p className="text-sm text-white/55">
          Premium Photoshop-class lab for {BRAND_NAME} — real tools, layers, adjust, history.
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className="rounded bg-[#c4a35a] px-4 py-2 text-sm font-semibold text-black"
            onClick={() => setPhotoOpen(true)}
          >
            Open photo editor
          </button>
          <button
            type="button"
            className="rounded border border-[#c4a35a]/50 px-4 py-2 text-sm font-semibold text-[#c4a35a]"
            onClick={() => setTemplateOpen(true)}
          >
            Open template editor
          </button>
          <Link href="/editor" className="rounded border border-white/20 px-4 py-2 text-sm">
            /editor
          </Link>
          <Link href="/template-editor" className="rounded border border-white/20 px-4 py-2 text-sm">
            /template-editor
          </Link>
        </div>
        {msg && <p className="text-xs text-[#c4a35a]">{msg}</p>}
      </div>

      <PhotoEditorModal
        open={photoOpen}
        title="Photo editor"
        imageUrl=""
        onClose={() => setPhotoOpen(false)}
        onSave={async (p: PhotoEditorSavePayload) => {
          setMsg(`Saved · layers=${p.edit_params.layers?.length ?? 0}`);
        }}
      />
      <TemplateEditorWorkspace
        open={templateOpen}
        title="Template editor"
        initialSlots={slots}
        onClose={() => setTemplateOpen(false)}
        onSave={async () => setMsg("Saved template")}
      />
    </div>
  );
}

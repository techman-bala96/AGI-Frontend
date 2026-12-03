"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FlowShell } from "@/components/thoranam/FlowShell";
import { listAlbumImages, listAlbumSheets, updateSlotAssignment, type AlbumSheet } from "@/lib/api";
import { hrefFor } from "@/lib/flow";

function TemplateInner() {
  const router = useRouter();
  const albumId = useSearchParams().get("albumId");
  const [sheets, setSheets] = useState<AlbumSheet[]>([]);
  const [images, setImages] = useState<Array<{ id: number; preview_url?: string; filename?: string }>>([]);
  const [sheetIx, setSheetIx] = useState(0);
  const [slotId, setSlotId] = useState<number | null>(null);
  const [photoId, setPhotoId] = useState<number | null>(null);
  const [error, setError] = useState("");

  async function load() {
    if (!albumId) return;
    const [s, imgs] = await Promise.all([
      listAlbumSheets(Number(albumId)),
      listAlbumImages(Number(albumId)),
    ]);
    setSheets(s);
    setImages(imgs);
    setSlotId(s[0]?.slots[0]?.id ?? null);
  }
  useEffect(() => {
    let cancel = false;
    load().catch((e) => { if (!cancel) setError(e instanceof Error ? e.message : "Could not load spreads"); });
    return () => { cancel = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [albumId]);

  const sheet = sheets[sheetIx];

  async function place(target = slotId) {
    if (!target || !photoId) {
      setError("Choose a photo and a slot.");
      return;
    }
    setError("");
    await updateSlotAssignment(target, { image_id: photoId });
    await load();
  }

  return (
    <FlowShell
      step="template"
      albumId={albumId}
      kicker="Step 09 · Template editor"
      headline="Shape the *spread* around the story."
      lede="Each hole comes from the catalog template. Place a real uploaded photo into it, then nudge the crop."
      onNext={async () => { if (albumId) router.push(hrefFor("video", albumId)); }}
      meta={sheet ? `Sheet ${sheetIx + 1} / ${sheets.length}` : "No spread"}
    >
      {error ? <div className="note" style={{ marginBottom: 12 }}>{error}</div> : null}
      {!sheet ? <div className="note">Select a catalog template before editing spreads.</div> : (
        <div className="editor" style={{ gridTemplateRows: "auto minmax(320px, 1fr) auto", minHeight: 560 }}>
          <div className="optbar">
            <button type="button" className="fld" onClick={() => setSheetIx((n) => Math.max(0, n - 1))}>Prev sheet</button>
            <span className="fld">Sheet {sheetIx + 1} / {sheets.length}</span>
            <button type="button" className="fld" onClick={() => setSheetIx((n) => Math.min(sheets.length - 1, n + 1))}>Next sheet</button>
            <button type="button" className="fld" onClick={() => void place()}>Place selected photo</button>
          </div>
          <div className="tools">
            <button type="button" className="on" aria-label="Frames">F</button>
          </div>
          <div className="canvas">
            <div className="tspread" style={{ background: "#f3eee6", minHeight: 280 }}>
              {sheet.slots.map((slot) => (
                <button
                  key={slot.id}
                  type="button"
                  className={`hole ${slot.id === slotId ? "act" : ""}`}
                  style={{ left: `${slot.x_pct || 0}%`, top: `${slot.y_pct || 0}%`, width: `${slot.width_pct || 8}%`, height: `${slot.height_pct || 8}%`, background: "#ddd" }}
                  onClick={() => { setSlotId(slot.id); if (photoId) void place(slot.id); }}
                >
                  {slot.preview_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={slot.preview_url} alt="" />
                  ) : null}
                  <span className="hb">{slot.slot_id_in_layout}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="panels">
            <div className="panel">
              <h5>Slot</h5>
              <p className="muted" style={{ fontSize: 12.5 }}>
                {(() => {
                  const slot = sheet.slots.find((s) => s.id === slotId);
                  const ins = slot?.instructions || {};
                  const roles = (ins.must_include_roles as string[]) || [];
                  return roles.length ? `Catalog asks for ${roles.join(", ")}` : "No role brief on this hole.";
                })()}
              </p>
            </div>
          </div>
          <div className="film">
            {images.map((img) => (
              <button key={img.id} type="button" className={`f ${photoId === img.id ? "on" : ""}`} onClick={() => setPhotoId(img.id)}>
                {img.preview_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={img.preview_url} alt="" />
                ) : null}
                <span>{img.filename || img.id}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </FlowShell>
  );
}

export default function TemplateEditorPage() {
  return <Suspense fallback={<div className="page">Loading…</div>}><TemplateInner /></Suspense>;
}

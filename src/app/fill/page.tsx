"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { FlowShell } from "@/components/thoranam/FlowShell";
import { getAlbum, getSetSlotLayout, listAlbumImages, listAlbumSheets, triggerAutoFill, type AlbumSheet, type SlotRulesDocument } from "@/lib/api";
import { AlbumSheetView } from "@/components/thoranam/AlbumSheetView";
import { fillOf, fillSummary } from "@/lib/albumFill";

function FillInner() {
  const albumId = useSearchParams().get("albumId");
  const [sheets, setSheets] = useState<AlbumSheet[]>([]);
  const [photos, setPhotos] = useState(0);
  const [images, setImages] = useState<Array<{ id: number; preview_url?: string | null }>>([]);
  const [doc, setDoc] = useState<SlotRulesDocument | null>(null);
  const [color, setColor] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!albumId) return;
    const [s, imgs] = await Promise.all([listAlbumSheets(Number(albumId)), listAlbumImages(Number(albumId)).catch(() => [])]);
    setSheets([...s].sort((a, b) => a.order - b.order));
    setPhotos(imgs.length);
    setImages(imgs);
  }, [albumId]);

  useEffect(() => {
    if (!albumId) return;
    getAlbum(Number(albumId))
      .then(async (album) => {
        const saved = album.background_config?.global_default_hex;
        setColor(typeof saved === "string" && saved ? saved : null);
        if (album.template_set_id) setDoc(await getSetSlotLayout(album.template_set_id));
      })
      .catch(() => undefined);
  }, [albumId]);

  useEffect(() => {
    load().catch(() => setError("Could not load the album."));
  }, [load]);

  async function run() {
    if (!albumId) return;
    setRunning(true);
    setError("");
    try {
      await triggerAutoFill(Number(albumId));
      for (let i = 0; i < 30; i += 1) {
        await new Promise((r) => setTimeout(r, 1000));
        await load();
        const s = await listAlbumSheets(Number(albumId));
        if (s.some((sh) => sh.slots.some((sl) => sl.image_id))) break;
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "The fill could not start.");
    } finally {
      setRunning(false);
    }
  }

  const sum = fillSummary(sheets);
  const files = (doc?.files || []).filter((f) => f.slots.length);
  const unique = new Set(sheets.flatMap((s) => s.slots).map((s) => s.image_id).filter(Boolean)).size;

  return (
    <FlowShell
      step="fill"
      albumId={albumId}
      headline="Rule-based fill"
      lede="Each slot gets the best photo for its placing and rule. A photo is used once. When nothing fits fully, the closest photo is placed and flagged."
      meta={`${sum.filled} of ${sum.total} slots filled · ${sum.flagged.length} flagged`}
    >
      {error ? <div className="c-note err" style={{ marginBottom: 16 }}>{error}</div> : null}
      <div className="c-grid four" style={{ marginBottom: 20 }}>
        <div className="c-card c-stat"><b>{photos}</b><small>Photos uploaded</small></div>
        <div className="c-card c-stat"><b>{sum.total}</b><small>Slots</small></div>
        <div className="c-card c-stat"><b>{sum.filled}</b><small>Filled</small></div>
        <div className="c-card c-stat"><b>{sum.flagged.length}</b><small>Partial match</small></div>
      </div>
      {sum.filled ? (
        <p className="c-muted" data-testid="fill-summary" style={{ margin: "-8px 0 16px", fontSize: 13.5 }}>
          {sum.filled} of {sum.total} slots filled · {sum.empty} empty · {unique} different photos, none used twice
        </p>
      ) : null}
      <div className="c-actions" style={{ marginBottom: 20 }}>
        <button className="c-btn solid" type="button" disabled={running || !albumId || photos === 0} onClick={() => void run()} data-testid="run-fill">
          {running ? "Filling…" : sum.filled ? "Fill again" : "Fill the album"}
        </button>
      </div>
      {sum.filled && files.length ? (
        <section className="album-grid" data-testid="fill-sheets" style={{ marginBottom: 20 }}>
          {files.map((f, i) => (
            <figure key={f.file_id} className="album-fig">
              <AlbumSheetView file={f} sheet={sheets[i]} images={images} color={color} testId={"fill-sheet-" + (i + 1)} />
              <figcaption>Sheet {i + 1} · {(sheets[i]?.slots || []).filter((s) => s.image_id).length} of {(sheets[i]?.slots || []).length} filled</figcaption>
            </figure>
          ))}
        </section>
      ) : null}
      {sum.flagged.length ? (
        <section className="c-card">
          <h2>Flagged slots</h2>
          <p className="sub">Placed with the closest photo. Check them in Edit.</p>
          <ul className="c-list flag-list">
            {sum.flagged.map((s) => {
              const f = fillOf(s);
              return (
                <li key={s.id}>
                  <span className="grow">{s.slot_id_in_layout}</span>
                  <small>{f?.warning || (f?.missing || []).join(", ") || "Partial match"}</small>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </FlowShell>
  );
}

export default function FillPage() {
  return (
    <Suspense fallback={null}>
      <FillInner />
    </Suspense>
  );
}

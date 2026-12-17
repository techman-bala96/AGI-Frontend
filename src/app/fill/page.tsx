"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { FlowShell } from "@/components/thoranam/FlowShell";
import { getAlbum, getSetSlotLayout, listAlbumImages, listAlbumSheets, triggerAutoFill, type AlbumSheet, type SlotRulesDocument } from "@/lib/api";
import { AlbumSheetView } from "@/components/thoranam/AlbumSheetView";
import { fillSummary } from "@/lib/albumFill";
import { albumChecks } from "@/lib/albumChecks";
import { OptionalChecks } from "@/components/thoranam/OptionalChecks";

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
  const checks = albumChecks(sheets);
  const spreadsReady = sheets.filter((s) => s.slots.length && s.slots.every((x) => x.image_id)).length;

  return (
    <FlowShell
      step="fill"
      albumId={albumId}
      headline="Rule-based fill"
      lede="Each window is filled with its best match. Click any spread or continue to Edit to swap or adjust photos."
      meta={sum.total ? sum.filled + " of " + sum.total + " windows filled · " + (sum.empty ? sum.empty + " still empty" : "Ready to edit") : ""}
    >
      {error ? <div className="c-note err" style={{ marginBottom: 16 }}>{error}</div> : null}
      <div className="c-grid three fill-stats" style={{ marginBottom: 20 }}>
        <div className="c-card c-stat"><b>{photos}</b><small>Photos uploaded</small></div>
        <div className="c-card c-stat"><b>{sum.filled} <span className="c-stat-of">/ {sum.total}</span></b><small>Windows filled</small></div>
        <div className="c-card c-stat"><b>{spreadsReady}</b><small>Spreads ready</small></div>
      </div>
      {sum.filled ? (
        <p className={"fill-status" + (sum.empty ? " warn" : "")} data-testid="fill-summary">
          {sum.empty
            ? sum.empty + (sum.empty === 1 ? " window still needs" : " windows still need") + " a photo. Open Edit to place one."
            : "All " + sum.total + " windows are filled with " + unique + " different photos."}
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
              <a className="spread-link" href={"/editor?albumId=" + albumId} aria-label={"Edit sheet " + (i + 1)}>
                <AlbumSheetView file={f} sheet={sheets[i]} images={images} color={color} testId={"fill-sheet-" + (i + 1)} />
              </a>
              <figcaption>Sheet {i + 1} · {(sheets[i]?.slots || []).filter((s) => s.image_id).length} of {(sheets[i]?.slots || []).length} filled</figcaption>
            </figure>
          ))}
        </section>
      ) : null}
      {sum.filled ? <OptionalChecks checks={checks} albumId={albumId} /> : null}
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

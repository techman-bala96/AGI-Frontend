"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FlowShell } from "@/components/thoranam/FlowShell";
import { getAlbum, getPublishedTemplateSet, listAlbumImages, listAlbumSheets, updateSlotAssignment, type AlbumSheet, type TemplateSet } from "@/lib/api";
import { AuthThumb } from "@/components/thoranam/FileReport";
import { hrefFor } from "@/lib/flow";
import { ReviewStudio, type TrayPhoto } from "@/components/review/ReviewStudio";

function TemplateInner() {
  const router = useRouter();
  const search = useSearchParams();
  const albumId = search.get("albumId");
  const [sheets, setSheets] = useState<AlbumSheet[]>([]);
  const [images, setImages] = useState<TrayPhoto[]>([]);
  const [sheetIx, setSheetIx] = useState(() => Math.max(0, Number(search.get("sheet")) || 0));
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [qualityGate, setQualityGate] = useState<{ passed?: boolean; problems?: string[] } | null>(null);
  const [albumStatus, setAlbumStatus] = useState("");
  const [size, setSize] = useState("15x28");
  const [templateSet, setTemplateSet] = useState<TemplateSet | null>(null);

  async function load() {
    if (!albumId) return;
    const s = await listAlbumSheets(Number(albumId));
    const imgs = await listAlbumImages(Number(albumId)).catch(() => []);
    setSheets(s);
    setSheetIx((ix) => Math.min(ix, Math.max(0, s.length - 1)));
    setImages(imgs as TrayPhoto[]);
  }
  useEffect(() => {
    let cancel = false;
    load()
      .catch((e) => { if (!cancel) setError(friendly(e, "The spreads could not be loaded.")); })
      .finally(() => { if (!cancel) setLoading(false); });
    if (albumId) {
      getAlbum(Number(albumId))
        .then((album) => {
          if (cancel) return;
          setAlbumStatus(String(album.status || ""));
          if (album.album_size) setSize(String(album.album_size));
          const gate = album.background_config?.quality_gate;
          setQualityGate(gate && typeof gate === "object" ? gate : null);
          if (album.template_set_id) {
            getPublishedTemplateSet(Number(album.template_set_id)).then(setTemplateSet).catch(() => setTemplateSet(null));
          }
        })
        .catch(() => { if (!cancel) setQualityGate(null); });
    } else {
      setLoading(false);
    }
    return () => { cancel = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [albumId]);

  const sheet = sheets[sheetIx];
  const all = sheets.flatMap((s, index) => s.slots.map((slot) => ({ slot, index })));
  const filled = all.filter(({ slot }) => slot.preview_url).length;
  const open = all.filter(({ slot }) => !slot.preview_url);
  const nextOpen = open.find(({ index }) => index > sheetIx) || open[0];

  async function place(slotId: number, imageId: number) {
    setError("");
    try {
      await updateSlotAssignment(slotId, { image_id: imageId });
      await load();
    } catch (e) {
      setError(friendly(e, "That photo could not be placed. Try again."));
    }
  }

  return (
    <FlowShell
      step="template"
      albumId={albumId}
      kicker="Step 09 · Review"
      headline="The finishing *room*."
      lede="Every spread from the catalog template, with the photos auto-fill placed. Fix the crop and the light, or place a photo by hand in any window it left open."
      onNext={async () => { if (albumId) router.push(hrefFor("video", albumId)); }}
      meta={sheets.length ? `${filled} of ${all.length} windows filled · ${sheets.length} spreads` : "No spreads yet"}
    >
      {error ? <div className="note state-error" role="alert" style={{ marginBottom: 12 }}>{error}</div> : null}
      {sheets.length ? (
        <div className={`review-summary ${open.length ? "warn" : "ok"}`} data-testid="quality-gate">
          <div className="rsum-main">
            <span className="rsum-ring" style={{ ["--p" as string]: `${all.length ? (filled / all.length) * 100 : 0}%` }}><b>{filled}</b><small>/{all.length}</small></span>
            <div>
              <b>{open.length === 0 ? "Every window has a photo." : `${open.length} ${open.length === 1 ? "window needs" : "windows need"} a photo before print.`}</b>
              <span>
                {open.length === 0
                  ? "Check heads, faces and light on each spread, then go on to the film."
                  : qualityGate?.problems?.[0]
                    ? `${qualityGate.problems[0]} Auto-fill leaves a window open rather than place a wrong photo.`
                    : "Auto-fill leaves a window open rather than place a photo that does not match its brief. Open it and place one from the Photos tab."}
              </span>
            </div>
          </div>
          {nextOpen ? (
            <button type="button" className="btn" onClick={() => setSheetIx(nextOpen.index)}>
              Review spread {String(nextOpen.index + 1).padStart(2, "0")} <span aria-hidden>→</span>
            </button>
          ) : null}
        </div>
      ) : null}
      {loading ? (
        <div className="state loading-state rs-skeleton" aria-busy="true"><span>Laying out the spreads</span></div>
      ) : !albumId ? (
        <div className="state empty-state"><b>No album is open</b><span>Start or resume an event from the studio first.</span></div>
      ) : !sheet ? (
        <div className="state empty-state">
          <b>No spreads yet</b>
          <span>{albumStatus === "AUTO_FILL_RUNNING" ? "Auto-fill is still placing photos. This page fills in when it finishes." : "Choose a template in Gambits and place the photos on the Album photos step. The spreads open here."}</span>
          {(templateSet?.files || []).filter((file) => file.thumbnail_url).slice(0, 1).map((file) => (
            <AuthThumb key={file.id ?? file.filename} url={file.thumbnail_url} alt={file.filename} className="cover" />
          ))}
        </div>
      ) : (
        <ReviewStudio
          albumId={albumId ? Number(albumId) : undefined}
          slots={sheet.slots}
          sheets={sheets.map((item) => ({ id: item.id, slots: item.slots }))}
          sheetIndex={sheetIx}
          onPickSheet={setSheetIx}
          onSave={(slotId, body) => { void updateSlotAssignment(slotId, body).catch(() => setError("A change could not be saved. Check the connection; it will be kept on this screen.")); }}
          images={images}
          onPlace={place}
          sheetSize={size}
          designUrl={typeof sheet.layout_json?.design_url === "string" ? sheet.layout_json.design_url : null}
          overlayUrl={typeof sheet.layout_json?.overlay_url === "string" ? sheet.layout_json.overlay_url : null}
        />
      )}
    </FlowShell>
  );
}

function friendly(e: unknown, fallback: string) {
  const raw = e instanceof Error ? e.message : "";
  if (/failed to fetch|network|aborted/i.test(raw)) return "The studio could not reach the server. Check the connection and try again.";
  return fallback;
}

export default function TemplateEditorPage() {
  return <Suspense fallback={<div className="page" />}><TemplateInner /></Suspense>;
}

"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FlowShell } from "@/components/thoranam/FlowShell";
import { getAlbum, getPublishedTemplateSet, listAlbumImages, listAlbumSheets, updateSlotAssignment, type AlbumSheet, type TemplateSet } from "@/lib/api";
import { AuthThumb } from "@/components/thoranam/FileReport";
import { hrefFor } from "@/lib/flow";
import { slotDisplayLabel } from "@/lib/slotRequirements";

function maskClip(mask?: { points?: number[][]; parts?: { op?: string; points: number[][] }[] } | null) {
  const parts = mask?.parts || [];
  if (parts.length) {
    const d = parts
      .map((part) => `${part.points.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join(" ")} Z`)
      .join(" ");
    return { kind: "path" as const, d, evenodd: parts.some((part) => part.op === "subtract") };
  }
  const points = mask?.points || [];
  if (points.length < 3) return undefined;
  return { kind: "polygon" as const, value: `polygon(${points.map(([x, y]) => `${x * 100}% ${y * 100}%`).join(",")})` };
}

function frameStyle(
  saved?: { x?: number; y?: number; width?: number; height?: number } | null,
  nudge?: { x: number; y: number; scale: number } | null
) {
  const w = saved?.width;
  const h = saved?.height;
  if (!w || !h) return { objectFit: "cover" as const, width: "100%", height: "100%", left: "0", top: "0", maxWidth: "none" };
  const scale = (nudge?.scale || 100) / 100;
  const x = (saved?.x || 0) - (nudge?.x || 0);
  const y = (saved?.y || 0) - (nudge?.y || 0);
  // left/top percentages are of the hole. A percentage margin is of the hole's width, which shoved portraits out of the window.
  return {
    width: `${(100 / w) * 100 / scale}%`,
    height: `${(100 / h) * 100 / scale}%`,
    left: `${-(x / w) * 100 / scale}%`,
    top: `${-(y / h) * 100 / scale}%`,
    maxWidth: "none",
    objectFit: "fill" as const,
  };
}

function roleName(role: string) {
  const known: Record<string, string> = {
    bride: "Bride",
    groom: "Groom",
    bride_mother: "Bride's mother",
    bride_father: "Bride's father",
    groom_mother: "Groom's mother",
    groom_father: "Groom's father",
  };
  return known[role] || role.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function TemplateInner() {
  const router = useRouter();
  const albumId = useSearchParams().get("albumId");
  const [sheets, setSheets] = useState<AlbumSheet[]>([]);
  const [images, setImages] = useState<Array<{ id: number; preview_url?: string; filename?: string }>>([]);
  const [sheetIx, setSheetIx] = useState(0);
  const [slotId, setSlotId] = useState<number | null>(null);
  const [photoId, setPhotoId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [crop, setCrop] = useState({ scale: 100, x: 0, y: 0 });
  const [qualityGate, setQualityGate] = useState<{ passed?: boolean; problems?: string[] } | null>(null);
  const [albumStatus, setAlbumStatus] = useState("");
  const [templateSet, setTemplateSet] = useState<TemplateSet | null>(null);

  async function load() {
    if (!albumId) return;
    const s = await listAlbumSheets(Number(albumId));
    const imgs = await listAlbumImages(Number(albumId)).catch(() => []);
    setSheets(s);
    setImages(imgs);
    setSlotId(s[0]?.slots[0]?.id ?? null);
  }
  useEffect(() => {
    let cancel = false;
    load().catch((e) => { if (!cancel) setError(e instanceof Error ? e.message : "Could not load spreads"); });
    if (albumId) {
      getAlbum(Number(albumId))
        .then((album) => {
          if (cancel) return;
        setAlbumStatus(String(album.status || ""));
        const gate = album.background_config?.quality_gate;
        setQualityGate(gate && typeof gate === "object" ? gate : null);
        if (album.template_set_id) {
          getPublishedTemplateSet(Number(album.template_set_id)).then(setTemplateSet).catch(() => setTemplateSet(null));
        }
        })
        .catch(() => { if (!cancel) setQualityGate(null); });
    }
    return () => { cancel = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [albumId]);

  const sheet = sheets[sheetIx];

  async function saveCrop(next = crop, target = slotId) {
    if (!target) return;
    setCrop(next);
    await updateSlotAssignment(target, { crop_data: next });
  }

  function nudge(partial: Partial<typeof crop>) {
    const next = { ...crop, ...partial };
    void saveCrop(next);
  }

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
      {!sheet && !(qualityGate && qualityGate.passed === false) ? <div className="note">Select a catalog template before editing spreads.</div> : (
        <div className="editor" style={{ gridTemplateRows: "auto minmax(320px, 1fr) auto", minHeight: 560 }}>
          <div className="optbar">
            <button type="button" className="fld" onClick={() => setSheetIx((n) => Math.max(0, n - 1))}>Prev sheet</button>
            <span className="fld">Sheet {sheetIx + 1} / {sheets.length}</span>
            <button type="button" className="fld" onClick={() => setSheetIx((n) => Math.min(sheets.length - 1, n + 1))}>Next sheet</button>
            <button type="button" className="fld" onClick={() => void place()}>Place or swap photo</button>
            <label className="fld">Move X <input aria-label="Move X" type="range" min={-40} max={40} value={crop.x} onChange={(e) => nudge({ x: Number(e.target.value) })} /></label>
            <label className="fld">Move Y <input aria-label="Move Y" type="range" min={-40} max={40} value={crop.y} onChange={(e) => nudge({ y: Number(e.target.value) })} /></label>
            <label className="fld">Scale <input aria-label="Scale" type="range" min={80} max={180} value={crop.scale} onChange={(e) => nudge({ scale: Number(e.target.value) })} /></label>
          </div>
          <div className="tools">
            <button type="button" className="on" aria-label="Frames">F</button>
          </div>
          <div className="canvas">
            {!sheet ? (
              <div className="tspread" data-testid="editor-layout" style={{ background: "#F3EEE6" }}>
                {(templateSet?.files || []).filter((file) => file.thumbnail_url).slice(0, 1).map((file) => (
                  <AuthThumb key={file.id ?? file.filename} url={file.thumbnail_url} alt={file.filename} className="cover" />
                ))}
              </div>
            ) : (
            <div className="tspread" data-testid="editor-layout" style={{ background: "#F3EEE6" }}>
              {sheet.slots.map((slot) => {
                const flagged = (qualityGate?.problems || []).some((problem) => problem.includes(slot.slot_id_in_layout));
                return (
                <button
                  key={slot.id}
                  type="button"
                  className={`hole ${slot.id === slotId ? "act" : ""} ${flagged ? "flagged" : ""}`}
                  style={{
                    left: `${slot.x_pct || 0}%`,
                    top: `${slot.y_pct || 0}%`,
                    width: `${slot.width_pct || 8}%`,
                    height: `${slot.height_pct || 8}%`,
                    background: "#1a1613",
                    clipPath: (() => {
                      const clip = maskClip((slot.instructions?.mask || null) as { points?: number[][]; parts?: { op?: string; points: number[][] }[] } | null);
                      if (!clip) return undefined;
                      if (clip.kind === "polygon") return clip.value;
                      return `path(${clip.evenodd ? "evenodd, " : ""}"${clip.d}")`;
                    })(),
                  }}
                  onClick={() => { setSlotId(slot.id); if (photoId) void place(slot.id); }}
                >
                  {slot.preview_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={slot.preview_url} alt="" style={{ position: "absolute", ...frameStyle(slot.crop_data, slot.id === slotId ? crop : null) }} />
                  ) : null}
                  {slot.preview_url ? null : (
                    <span className="hb">{slotDisplayLabel(slot.slot_id_in_layout, String(slot.instructions?.text || ""))}</span>
                  )}
                </button>
                );
              })}
              <div className="fold" aria-hidden="true" />
            </div>
            )}
          </div>
          <div className="panels">
            {qualityGate && qualityGate.passed === false ? (
              <div className="panel gate" data-testid="quality-gate">
                <h5>Quality gate</h5>
                <p>This album is {albumStatus || "FAILED"}. The fill did not pass, so the cause is listed here and the spread stays on screen.</p>
                <ul className="problems">
                  {(qualityGate.problems || ["The quality gate failed, and it did not say why."]).map((problem) => <li key={problem}>{problem}</li>)}
                </ul>
              </div>
            ) : null}
            <div className="panel">
              <h5 style={{ letterSpacing: "0.02em", textTransform: "none", fontFamily: "inherit", fontSize: 14, color: "var(--paper)" }}>This hole</h5>
              <p className="muted" style={{ fontSize: 12.5 }}>
                {(() => {
                  const slot = sheet?.slots.find((s) => s.id === slotId);
                  const ins = slot?.instructions || {};
                  const roles = (ins.must_include_roles as string[]) || [];
                  const fill = (ins.fill || {}) as { warning?: string; match?: string };
                  const text = String(ins.text || "").trim();
                  const who = roles.map(roleName).join(" and ");
                  const brief = text || (who ? `This hole is for ${who}.` : "No role brief on this hole.");
                  return (
                    <>
                      {brief}
                      {fill.warning ? <span className="note" style={{ display: "block", marginTop: 8 }}>{fill.warning}</span> : null}
                    </>
                  );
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

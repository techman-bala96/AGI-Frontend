"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FlowShell } from "@/components/thoranam/FlowShell";
import { AlbumSheetView } from "@/components/thoranam/AlbumSheetView";
import {
  getAlbum,
  getSetSlotLayout,
  listAlbumImages,
  listAlbumSheets,
  setBackgroundConfig,
  triggerRender,
  type AlbumSheet,
  type SlotRulesDocument,
} from "@/lib/api";
import { fillOf, fillSummary } from "@/lib/albumFill";

const PRESETS = [
  { id: "plain", label: "Plain original", hex: null as string | null },
  { id: "grey", label: "Mild grey", hex: "#E5E7EB" },
  { id: "ivory", label: "Soft ivory", hex: "#F5F0E6" },
  { id: "sand", label: "Warm sand", hex: "#E9DCC9" },
  { id: "charcoal", label: "Charcoal", hex: "#3A3A3C" },
];

function hexToRgb(hex: string) {
  const v = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16));
}
function rgbToHex(r: number, g: number, b: number) {
  return "#" + [r, g, b].map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0")).join("").toUpperCase();
}

function ReviewInner() {
  const router = useRouter();
  const albumId = useSearchParams().get("albumId");
  const [doc, setDoc] = useState<SlotRulesDocument | null>(null);
  const [sheets, setSheets] = useState<AlbumSheet[]>([]);
  const [color, setColor] = useState<string | null>("#E5E7EB");
  const [index, setIndex] = useState(0);
  const [images, setImages] = useState<Array<{ id: number; preview_url?: string | null }>>([]);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!albumId) return;
    (async () => {
      try {
        const album = await getAlbum(Number(albumId));
        const saved = album.background_config?.global_default_hex;
        if (typeof saved === "string") setColor(saved || null);
        const [s, layout, imgs] = await Promise.all([
          listAlbumSheets(Number(albumId)),
          album.template_set_id ? getSetSlotLayout(album.template_set_id) : Promise.resolve(null),
          listAlbumImages(Number(albumId)).catch(() => []),
        ]);
        setImages(imgs);
        setSheets([...s].sort((a, b) => a.order - b.order));
        setDoc(layout);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not load the album");
      }
    })();
  }, [albumId]);

  const files = useMemo(() => (doc?.files || []).filter((f) => f.slots.length), [doc]);
  const file = files[index] || null;
  const sum = fillSummary(sheets);
  const rgb = color ? hexToRgb(color) : [255, 255, 255];

  async function exportAlbum() {
    if (!albumId) return;
    setError("");
    try {
      await setBackgroundConfig(Number(albumId), { global_default_hex: color || "", global_default_rgb: color ? rgb.join(",") : "" });
      await triggerRender(Number(albumId));
      router.push(`/export?albumId=${albumId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Export could not start");
    }
  }

  async function saveColor(next: string | null) {
    setColor(next);
    setNotice("");
    if (!albumId) return;
    try {
      await setBackgroundConfig(Number(albumId), { global_default_hex: next || "", global_default_rgb: next ? hexToRgb(next).join(",") : "" });
      setNotice("Colour saved.");
    } catch {
      setNotice("");
    }
  }

  return (
    <FlowShell
      step="review"
      albumId={albumId}
      headline="Review & export"
      lede="Templates start plain. Choose the template colour, check flagged slots, then export."
      onNext={exportAlbum}
      nextLabel="Export album"
      meta={`${sum.filled} of ${sum.total} slots filled · ${sum.flagged.length} flagged`}
    >
      {error ? <div className="c-note err" style={{ marginBottom: 16 }}>{error}</div> : null}
      <div className="c-split">
        <div>
          <div className="file-tabs" role="tablist">
            {files.map((f, i) => (
              <button key={f.file_id} type="button" className={i === index ? "on" : ""} onClick={() => setIndex(i)}>Sheet {i + 1}</button>
            ))}
          </div>
          {file ? (
            <AlbumSheetView file={file} sheet={sheets[index]} images={images} color={color} testId="review-sheet" />
          ) : <div className="c-note">Choose a template set in step 3 to review it here.</div>}
        </div>
        <aside className="c-grid" style={{ gap: 16 }}>
          <section className="c-card" data-testid="template-color">
            <h2>Template colour</h2>
            <p className="sub">Applied to the template design. Photos keep their own colour.</p>
            <div className="c-grid" style={{ gap: 8 }}>
              {PRESETS.map((p) => (
                <button key={p.id} type="button" className={"c-color" + ((p.hex || null) === (color || null) ? " on" : "")} onClick={() => void saveColor(p.hex)}>
                  <span className="c-swatch" style={{ background: p.hex || "linear-gradient(135deg,#fff 45%,#d6d3cd 45%,#d6d3cd 55%,#fff 55%)" }} />
                  <span style={{ flex: 1 }}>{p.label}</span>
                  <small className="c-muted">{p.hex || "—"}</small>
                </button>
              ))}
            </div>
            <div style={{ marginTop: 16 }}>
              <h3 className="c-section-title">Custom RGB</h3>
              {(["R", "G", "B"] as const).map((ch, i) => (
                <label key={ch} style={{ display: "grid", gridTemplateColumns: "18px 1fr 40px", alignItems: "center", gap: 10, fontSize: 13 }}>
                  <span>{ch}</span>
                  <input type="range" min={0} max={255} value={rgb[i]} onChange={(e) => {
                    const next = [...rgb];
                    next[i] = Number(e.target.value);
                    setColor(rgbToHex(next[0], next[1], next[2]));
                  }} onPointerUp={() => void saveColor(color)} onKeyUp={() => void saveColor(color)} aria-label={"Template colour " + ch} />
                  <span className="c-muted" style={{ textAlign: "right" }}>{rgb[i]}</span>
                </label>
              ))}
              <div className="c-actions" style={{ marginTop: 10 }}>
                <input type="color" value={color || "#FFFFFF"} onChange={(e) => void saveColor(e.target.value.toUpperCase())} aria-label="Pick a colour" />
                <span className="c-muted" style={{ fontSize: 13 }}>{color || "Plain"}</span>
                {notice ? <span className="c-tag ok">{notice}</span> : null}
              </div>
            </div>
          </section>
          <section className="c-card" data-testid="review-edit">
            <h2>Photo editing</h2>
            <p className="sub">Move, zoom, rotate, flip, light, colour, presets and detail for any slot. The template stays fixed.</p>
            <a className="c-btn" href={"/editor?albumId=" + albumId}>Open the photo editor</a>
          </section>
          <section className="c-card">
            <h2>Flagged slots</h2>
            {sum.flagged.length ? (
              <ul className="c-list flag-list">
                {sum.flagged.map((s) => (
                  <li key={s.id}><span className="grow">{s.slot_id_in_layout}</span><small>{fillOf(s)?.warning || "Partial match"}</small></li>
                ))}
              </ul>
            ) : <p className="sub" style={{ margin: 0 }}>{sum.filled ? "No flagged slots." : "Nothing filled yet."}</p>}
          </section>
        </aside>
      </div>
    </FlowShell>
  );
}

export default function ReviewPage() {
  return (
    <Suspense fallback={null}>
      <ReviewInner />
    </Suspense>
  );
}

"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FlowShell } from "@/components/thoranam/FlowShell";
import { getAlbum, getPublishedTemplateSet, listAlbumImages, listAlbumSheets, updateSlotAssignment, type AlbumSheet, type TemplateSet } from "@/lib/api";
import { AuthThumb } from "@/components/thoranam/FileReport";
import { hrefFor } from "@/lib/flow";
import { slotDisplayLabel } from "@/lib/slotRequirements";
import { ReviewStudio } from "@/components/review/ReviewStudio";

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
      {qualityGate && qualityGate.passed === false ? (
        <div className="note" data-testid="quality-gate" style={{ marginBottom: 12 }}>
          <div>
            <b>Album {albumStatus || "FAILED"}</b>
            <div>The fill did not pass. The spread stays editable and the cause is listed here.</div>
            <ul className="problems">
              {(qualityGate.problems || []).map((problem) => <li key={problem}>{problem}</li>)}
            </ul>
          </div>
        </div>
      ) : null}
      {!sheet && !(qualityGate && qualityGate.passed === false) ? <div className="note">Select a catalog template before editing spreads.</div> : sheet ? (
        <ReviewStudio
          albumId={albumId ? Number(albumId) : undefined}
          slots={sheet.slots}
          onSave={(slotId, body) => { void updateSlotAssignment(slotId, body); }}
        />
      ) : (
        <div className="tspread" data-testid="editor-layout" style={{ background: "#F3EEE6" }}>
          {(templateSet?.files || []).filter((file) => file.thumbnail_url).slice(0, 1).map((file) => (
            <AuthThumb key={file.id ?? file.filename} url={file.thumbnail_url} alt={file.filename} className="cover" />
          ))}
        </div>
      )}
    </FlowShell>
  );
}

export default function TemplateEditorPage() {
  return <Suspense fallback={<div className="page">Loading…</div>}><TemplateInner /></Suspense>;
}

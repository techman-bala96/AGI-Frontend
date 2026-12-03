"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FlowShell } from "@/components/thoranam/FlowShell";
import { listAlbumImages, mediaUrl, registerUploadedImage, triggerAutoFill } from "@/lib/api";
import { hrefFor } from "@/lib/flow";
import { uploadChunked } from "@/lib/upload";

type Img = {
  id: number;
  status: string;
  preview_url?: string;
  filename?: string;
  quality_score?: number;
  cull_status?: string | null;
  technical_metadata?: { reasons?: string[]; duplicate_of?: number | null; face_count?: number; low_res?: boolean } | null;
};

function UploadInner() {
  const router = useRouter();
  const albumId = useSearchParams().get("albumId");
  const [images, setImages] = useState<Img[]>([]);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [error, setError] = useState("");
  const [filling, setFilling] = useState(false);

  async function refresh() {
    if (!albumId) return;
    setImages(await listAlbumImages(Number(albumId)).catch(() => []));
  }
  useEffect(() => {
    if (!albumId) return;
    listAlbumImages(Number(albumId)).then(setImages).catch(() => setImages([]));
  }, [albumId]);

  async function onFiles(list: FileList | null) {
    if (!albumId || !list?.length) return;
    setError("");
    for (const file of Array.from(list)) {
      try {
        const done = await uploadChunked(Number(albumId), file, "photo", (ratio) => {
          setProgress((p) => ({ ...p, [file.name]: ratio }));
        });
        await registerUploadedImage(Number(albumId), { filename: file.name, s3_key: done.key });
      } catch (e) {
        const raw = e instanceof Error ? e.message : "";
        setError(/failed to fetch|network|aborted/i.test(raw)
          ? "The studio could not reach the server. Check the connection and try again."
          : raw || `Could not upload ${file.name}`);
      }
    }
    await refresh();
  }

  async function fill() {
    if (!albumId) return;
    setFilling(true);
    try {
      await triggerAutoFill(Number(albumId));
      router.push(hrefFor("template", albumId));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Auto-fill failed");
    } finally {
      setFilling(false);
    }
  }

  return (
    <FlowShell
      step="upload"
      albumId={albumId}
      kicker="Step 07 · Album photos"
      headline="Bring in the *whole* shoot."
      lede="Each photo is sent in parts. A light preview stays here, and the count updates when the file has landed."
      onNext={async () => { if (albumId) router.push(hrefFor("photo", albumId)); }}
      meta={`${images.length} photos stored`}
    >
      {error ? <div className="note" style={{ marginBottom: 12 }}>{error}</div> : null}
      <div className="two">
        <div className="rv">
          <label className="drop" style={{ display: "block" }}>
            <div style={{ fontWeight: 600, margin: "6px 0 2px", fontSize: 16 }}>Drop photos or choose files</div>
            <div className="muted" style={{ fontSize: 13 }}>Chunked upload · resumable part size on the server</div>
            <input type="file" accept="image/*" multiple hidden onChange={(e) => void onFiles(e.target.files)} />
          </label>
          <div className="upgrid" style={{ marginTop: 14 }}>
            {images.map((img) => (
              <div key={img.id} className="up">
                {img.preview_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={mediaUrl(img.preview_url)} alt={img.filename || ""} />
                ) : <div style={{ background: "#2a2622", height: "100%" }} />}
                <div className="st">
                  <span>{img.cull_status === "culled" ? "Duplicate" : img.cull_status === "rejected" ? "Rejected" : "Kept"}</span>
                  <span className="mono">{Math.round((img.quality_score || 0) * 100)}</span>
                </div>
                {(img.technical_metadata?.reasons || []).slice(0, 2).map((reason, index) => (
                  <div key={`${img.id}-${index}-${reason}`} className="st" style={{ fontSize: 10 }}>{reason}</div>
                ))}
              </div>
            ))}
          </div>
        </div>
        <div className="card pad rv">
          <h2 className="h2">Upload</h2>
          <div className="stat" style={{ margin: "10px 0 16px" }}>
            <b>{images.length}</b>
            <span>photos registered for this album</span>
          </div>
          <div className="queue">
            {Object.entries(progress).map(([name, ratio]) => (
              <div key={name} className="qrow">
                <span>{name}</span>
                <span className="mono muted">{Math.round(ratio * 100)}%</span>
                <div className="bar"><i style={{ width: `${ratio * 100}%` }} /></div>
              </div>
            ))}
          </div>
          <button className="btn warm" type="button" style={{ width: "100%", marginTop: 18 }} disabled={filling || !images.length} onClick={() => void fill()}>
            <span>{filling ? "Filling…" : "Place photos into the spreads"}</span>
          </button>
        </div>
      </div>
    </FlowShell>
  );
}

export default function UploadPage() {
  return <Suspense fallback={<div className="page">Loading…</div>}><UploadInner /></Suspense>;
}

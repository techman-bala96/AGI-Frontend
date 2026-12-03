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
      setError("Auto-fill could not start. Check the connection and try again.");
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
      {error ? <div className="note state-error" role="alert" style={{ marginBottom: 12 }}>{error}</div> : null}
      <div className="up2">
        <div className="rv up2-main">
          <label className="drop up2-drop">
            <span className="up2-icon" aria-hidden>
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></svg>
            </span>
            <b>Drop photos or choose files</b>
            <span>JPEG, PNG or HEIC. Large files go up in parts and pick up again if the connection drops.</span>
            <input type="file" accept="image/*" multiple hidden onChange={(e) => void onFiles(e.target.files)} />
          </label>
          {images.length === 0 ? (
            <div className="state empty-state" style={{ marginTop: 14 }}><b>No photos yet</b><span>The whole shoot goes here. Duplicates and blurred frames are set aside, never deleted.</span></div>
          ) : (
            <div className="up2-grid">
              {images.map((img) => {
                const reasons = img.technical_metadata?.reasons || [];
                const state = img.cull_status === "culled" ? "Duplicate" : img.cull_status === "rejected" ? "Set aside" : "Kept";
                return (
                  <figure key={img.id} className={`up2-item ${state === "Kept" ? "" : "off"}`}>
                    <div className="up2-pic">
                      {img.preview_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={mediaUrl(img.preview_url)} alt={img.filename || ""} loading="lazy" decoding="async" />
                      ) : <div className="up2-wait"><span>Preview on its way</span></div>}
                      <span className={`pill ${state === "Kept" ? "tone-ok" : "tone-warn"}`}>{state}</span>
                    </div>
                    <figcaption>
                      <span className="up2-name" title={img.filename || ""}>{img.filename || `Photo ${img.id}`}</span>
                      {img.quality_score ? <span className="mono">Q {Math.round(img.quality_score * 100)}</span> : null}
                    </figcaption>
                    {reasons.length ? <p className="up2-why">{reasons.slice(0, 2).map(sentence).join(" ")}</p> : null}
                  </figure>
                );
              })}
            </div>
          )}
        </div>
        <aside className="card pad rv up2-side">
          <span className="rs-label">This album</span>
          <div className="up2-count"><b>{images.length}</b><span>photos stored</span></div>
          <dl className="dash-stats" style={{ gridTemplateColumns: "repeat(3,minmax(0,1fr))" }}>
            <div><dt>Kept</dt><dd>{images.filter((img) => !img.cull_status || img.cull_status === "kept" || img.cull_status === "selected").length}</dd></div>
            <div><dt>Duplicates</dt><dd>{images.filter((img) => img.cull_status === "culled").length}</dd></div>
            <div><dt>Set aside</dt><dd>{images.filter((img) => img.cull_status === "rejected").length}</dd></div>
          </dl>
          {Object.keys(progress).length ? (
            <div className="queue" style={{ marginTop: 14 }}>
              {Object.entries(progress).map(([name, ratio]) => (
                <div key={name} className="qrow">
                  <span>{name}</span>
                  <span className="mono muted">{Math.round(ratio * 100)}%</span>
                  <div className="bar"><i style={{ width: `${ratio * 100}%` }} /></div>
                </div>
              ))}
            </div>
          ) : null}
          <button className="btn primary" type="button" style={{ width: "100%", marginTop: 18, justifyContent: "center" }} disabled={filling || !images.length} onClick={() => void fill()}>
            <span>{filling ? "Placing photos" : "Place photos into the spreads"}</span>
          </button>
          <p className="muted" style={{ fontSize: 12.5, margin: "10px 0 0", lineHeight: 1.5 }}>Auto-fill reads faces and scenes, then fills each window that has a matching photo. Windows it cannot match stay open for you.</p>
        </aside>
      </div>
    </FlowShell>
  );
}

export default function UploadPage() {
  return <Suspense fallback={<div className="page" />}><UploadInner /></Suspense>;
}

/** A full sentence from a cull reason, so it never reads as a cut-off fragment. */
function sentence(reason: string) {
  const text = reason.trim().replace(/_/g, " ");
  if (!text) return "";
  const first = text.charAt(0).toUpperCase() + text.slice(1);
  return /[.!?]$/.test(first) ? first : `${first}.`;
}

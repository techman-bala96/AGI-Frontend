"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FlowShell } from "@/components/thoranam/FlowShell";
import {
  createIdentity,
  detectFaces,
  finalizeIdentityFromSamples,
  getAlbum,
  getEventTypes,
  getIdentitySampleUploadUrl,
  getRolePack,
  listIdentities,
} from "@/lib/api";
import { hrefFor } from "@/lib/flow";

type FaceBox = { x: number; y: number; width: number; height: number; name: string; role: string };
type Identity = { id: number; label: string; role_key?: string | null; has_centroid?: boolean };

function FacesInner() {
  const router = useRouter();
  const albumId = useSearchParams().get("albumId");
  const [preview, setPreview] = useState<string | null>(null);
  const [faces, setFaces] = useState<FaceBox[]>([]);
  const [roles, setRoles] = useState<Array<{ key: string; label: string }>>([]);
  const [people, setPeople] = useState<Identity[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customRole, setCustomRole] = useState("");

  async function refresh() {
    if (!albumId) return;
    setPeople(await listIdentities(Number(albumId)).catch(() => []));
  }

  useEffect(() => {
    if (!albumId) return;
    void refresh();
    (async () => {
      try {
        const album = await getAlbum(Number(albumId));
        const events = await getEventTypes();
        const ev = events.find((e) => e.id === album.event_type_id);
        if (ev?.slug) {
          const pack = await getRolePack(ev.slug);
          setRoles(
            (pack?.roles || [])
              .filter((r) => !["photographer", "second_shooter"].includes(r.key))
              .map((r) => ({ key: r.key, label: r.label }))
          );
        }
      } catch {
        setRoles([]);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [albumId]);

  async function onFile(file: File) {
    if (!albumId) return;
    setBusy(true);
    setError("");
    setPreview(URL.createObjectURL(file));
    try {
      const found = await detectFaces(Number(albumId), file);
      const preferred = roles.find((r) => r.key === "bride") || roles.find((r) => r.key === "groom") || roles[0];
      setFaces(found.faces.map((b) => ({ ...b, name: "", role: preferred?.key || "" })));
      if (!found.faces.length) setError("No face was detected. Try another photo, or register with a custom name from a tighter crop.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Detection failed");
    } finally {
      setBusy(false);
    }
  }

  async function registerOne(face: FaceBox, index: number) {
    if (!albumId || !preview) return;
    const label = face.name.trim();
    if (!label) {
      setError("Name each face before registering.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const role = roles.find((r) => r.key === face.role);
      const created = await createIdentity(Number(albumId), label, role?.key);
      const img = new Image();
      img.src = preview;
      await img.decode();
      const canvas = document.createElement("canvas");
      const side = 320;
      canvas.width = side;
      canvas.height = side;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not crop the face");
      const sx = face.x * img.naturalWidth;
      const sy = face.y * img.naturalHeight;
      const sw = Math.max(1, face.width * img.naturalWidth);
      const sh = Math.max(1, face.height * img.naturalHeight);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, side, side);
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Crop failed"))), "image/jpeg", 0.9);
      });
      const { upload_url, key } = await getIdentitySampleUploadUrl(Number(albumId), created.id, `${label}.jpg`);
      const put = await fetch(upload_url, { method: "PUT", body: blob, headers: { "Content-Type": "image/jpeg" } });
      if (!put.ok) throw new Error("Sample upload failed");
      await finalizeIdentityFromSamples(Number(albumId), created.id, [key]);
      setFaces((list) => list.filter((_, i) => i !== index));
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not register");
    } finally {
      setBusy(false);
    }
  }

  async function registerCustom() {
    if (!albumId || !customName.trim()) return;
    setBusy(true);
    setError("");
    try {
      const role = roles.find((r) => r.key === customRole);
      const label = role ? `${customName.trim()} · ${role.label}` : customName.trim();
      await createIdentity(Number(albumId), label);
      setCustomName("");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not register");
    } finally {
      setBusy(false);
    }
  }

  return (
    <FlowShell
      step="faces"
      albumId={albumId}
      kicker="Step 05 · Faces"
      headline="Register the *people* who matter."
      lede="Upload one photo. Faces are detected, then you name each one with an event role or a custom name. Only these people can be required in a slot."
      onNext={async () => {
        if (!albumId) return;
        router.push(hrefFor("slots", albumId));
      }}
      meta={`${people.length} registered`}
    >
      {error ? <div className="note state-error" role="alert" style={{ marginBottom: 14 }}>{error}</div> : null}
      <div className="two">
        <div className="rv">
          <div className="detect">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="Uploaded group" />
            ) : (
              <div className="fc-empty">
                <svg viewBox="0 0 48 48" width="40" height="40" fill="none" stroke="currentColor" strokeWidth="1.4"><circle cx="24" cy="19" r="8" /><path d="M8 42c2-9 8-13 16-13s14 4 16 13" /><path d="M6 14V6h8M42 14V6h-8M6 34v8h8M42 34v8h-8" /></svg>
                <b>Add one photo with the key people</b>
                <span>Faces are found for you. Name each one, and only those people can be required in a window.</span>
              </div>
            )}
            {busy ? <div className="scan" /> : null}
            {faces.map((f, i) => (
              <div key={i} className="fbox" style={{ left: `${f.x * 100}%`, top: `${f.y * 100}%`, width: `${f.width * 100}%`, height: `${f.height * 100}%` }}>
                <span>{f.name || "Unnamed"}</span>
              </div>
            ))}
          </div>
          <label className="drop" style={{ marginTop: 14, display: "block" }}>
            <div style={{ fontWeight: 600, marginTop: 6 }}>Add a photo</div>
            <div className="muted" style={{ fontSize: 13 }}>JPG or PNG · faces are detected on the server</div>
            <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void onFile(f); }} />
          </label>
          <div className="person fc-custom" style={{ marginTop: 10 }}>
            <input value={customName} placeholder="Custom name" aria-label="Custom name" onChange={(e) => setCustomName(e.target.value)} style={{ background: "transparent", border: 0, color: "inherit", width: "100%" }} />
            <select className="sel-role" value={customRole} aria-label="Role" onChange={(e) => setCustomRole(e.target.value)}>
              <option value="">Custom</option>
              {roles.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
            </select>
            <button className="btn" type="button" disabled={busy || !customName.trim()} onClick={() => void registerCustom()}>Register</button>
          </div>
          {faces.map((f, i) => (
            <div key={i} className="person" style={{ marginTop: 10 }}>
              <div />
              <div>
                <input value={f.name} placeholder="Name" aria-label="Name" onChange={(e) => setFaces((list) => list.map((x, n) => n === i ? { ...x, name: e.target.value } : x))} style={{ background: "transparent", border: 0, color: "inherit", font: "inherit", width: "100%" }} />
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <select className="sel-role" value={f.role} onChange={(e) => setFaces((list) => list.map((x, n) => n === i ? { ...x, role: e.target.value } : x))}>
                  <option value="">Custom</option>
                  {roles.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
                </select>
                <button className="btn" type="button" disabled={busy} onClick={() => void registerOne(f, i)}>Register</button>
              </div>
            </div>
          ))}
        </div>
        <div className="card pad rv">
          <div className="sec-h" style={{ marginBottom: 12 }}>
            <h2 className="h2">Face registry</h2>
            <span className="chip ok">{people.length} people</span>
          </div>
          <div className="reg">
            {people.length === 0 ? <p className="muted" style={{ margin: 0, fontSize: 13 }}>Nobody is registered yet. Add a photo and name the faces it finds.</p> : people.map((p) => (
              <div key={p.id} className="person">
                <div className="face fc-avatar" aria-hidden>{p.label.trim().charAt(0).toUpperCase()}</div>
                <div><b>{p.label}</b><small>{[p.role_key ? p.role_key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) : "", p.has_centroid ? "Sample stored" : "No sample yet"].filter(Boolean).join(" · ")}</small></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </FlowShell>
  );
}

export default function FacesPage() {
  return <Suspense fallback={<div className="page" />}><FacesInner /></Suspense>;
}

"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { FlowShell } from "@/components/thoranam/FlowShell";
import {
  createIdentity,
  deleteIdentity,
  detectFaces,
  finalizeIdentityFromSamples,
  getIdentitySampleUploadUrl,
  listIdentities,
  sameOrigin,
  uploadIdentityPhoto,
} from "@/lib/api";
import { PLACE_CATEGORIES, RELATION_LABELS, isPlace } from "@/lib/eventCategories";

type Identity = {
  id: number;
  label: string;
  role_key?: string | null;
  has_centroid: boolean;
  has_photo?: boolean;
  photo_preview?: string | null;
};

type FaceCard = {
  id: number;
  crop: string;
  name: string;
  relation: string;
  status: "idle" | "saving" | "saved";
  error?: string;
};

function pretty(key?: string | null) {
  const text = (key || "").replace(/^place:/, "").replace(/_/g, " ");
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : "—";
}

function cropToFile(dataUrl: string, index: number): File {
  const [head, body] = dataUrl.split(",");
  const mime = /data:([^;]+)/.exec(head)?.[1] || "image/jpeg";
  const bin = atob(body);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new File([bytes], `face-${index + 1}.jpg`, { type: mime });
}

function UploadIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 16V4" />
      <path d="m7 9 5-5 5 5" />
      <path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
    </svg>
  );
}

function ImageIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="m21 16-4.5-4.5L8 20" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 6h18" />
      <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
      <path d="M10 11v6M14 11v6" />
    </svg>
  );
}

function RegisterInner() {
  const params = useSearchParams();
  const albumId = params.get("albumId");
  const [rows, setRows] = useState<Identity[]>([]);
  const [name, setName] = useState("");
  const [relation, setRelation] = useState(RELATION_LABELS[0]);
  const [photo, setPhoto] = useState<File | null>(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [place, setPlace] = useState("");
  const [placeCat, setPlaceCat] = useState(PLACE_CATEGORIES[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const fileRef = useRef<HTMLInputElement>(null);
  const [detecting, setDetecting] = useState(false);
  const [pickedName, setPickedName] = useState("");
  const [pickedFile, setPickedFile] = useState<File | null>(null);
  const [pickedPreview, setPickedPreview] = useState("");
  const [faces, setFaces] = useState<FaceCard[] | null>(null);
  const [detectError, setDetectError] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [removing, setRemoving] = useState<number | null>(null);

  const placeFileRef = useRef<HTMLInputElement>(null);
  const [placePhoto, setPlacePhoto] = useState<File | null>(null);
  const [placePreview, setPlacePreview] = useState("");

  const load = useCallback(() => {
    if (!albumId) return;
    listIdentities(Number(albumId)).then((list) => setRows(list as Identity[])).catch(() => setRows([]));
  }, [albumId]);
  useEffect(load, [load]);

  const people = rows.filter((r) => !isPlace(r));
  const places = rows.filter(isPlace);

  async function attachFace(identityId: number, file: File | Blob, filename: string) {
    const { upload_url, key } = await getIdentitySampleUploadUrl(Number(albumId), identityId, filename);
    const put = await fetch(sameOrigin(upload_url), { method: "PUT", body: file, headers: { "Content-Type": file.type || "image/jpeg" } });
    if (!put.ok) return false;
    await finalizeIdentityFromSamples(Number(albumId), identityId, [key]);
    return true;
  }

  async function addPerson(e: React.FormEvent) {
    e.preventDefault();
    if (!albumId || !name.trim()) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const created = await createIdentity(Number(albumId), name.trim(), relation.toLowerCase());
      if (photo) {
        const ok = await attachFace(created.id, photo, photo.name || "face.jpg");
        if (!ok) setError("Saved " + name.trim() + ", but the face photo did not upload. Try adding it again.");
      }
      setNotice(name.trim() + " registered.");
      setName("");
      setPhoto(null);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not register this person");
    } finally {
      setBusy(false);
    }
  }

  function pickPlacePhoto(file: File | null | undefined) {
    if (!file) return;
    setPlacePhoto(file);
    setPlacePreview((old) => {
      if (old) URL.revokeObjectURL(old);
      return URL.createObjectURL(file);
    });
    if (placeFileRef.current) placeFileRef.current.value = "";
  }

  function clearPlacePhoto() {
    setPlacePhoto(null);
    setPlacePreview((old) => {
      if (old) URL.revokeObjectURL(old);
      return "";
    });
  }

  async function addPlace(e: React.FormEvent) {
    e.preventDefault();
    if (!albumId || !place.trim()) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const created = await createIdentity(Number(albumId), place.trim(), `place:${placeCat.toLowerCase()}`);
      if (placePhoto) {
        try {
          await uploadIdentityPhoto(Number(albumId), created.id, placePhoto);
        } catch {
          setError("Saved " + place.trim() + ", but its photo did not upload. Remove it and add it again with the photo.");
        }
      }
      setNotice(place.trim() + " added.");
      setPlace("");
      clearPlacePhoto();
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not register this place");
    } finally {
      setBusy(false);
    }
  }

  async function removeRow(row: Identity) {
    if (!albumId) return;
    setRemoving(row.id);
    setError("");
    try {
      await deleteIdentity(Number(albumId), row.id);
      setNotice(row.label + " removed.");
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove " + row.label);
    } finally {
      setRemoving(null);
    }
  }

  async function onPick(file: File | null | undefined) {
    if (!file || !albumId) return;
    setDetecting(true);
    setDetectError("");
    setNotice("");
    setFaces(null);
    setPickedName(file.name);
    setPickedFile(file);
    setPickedPreview((old) => {
      if (old) URL.revokeObjectURL(old);
      return URL.createObjectURL(file);
    });
    try {
      const result = await detectFaces(Number(albumId), file);
      const cards: FaceCard[] = (result.faces || [])
        .filter((f) => Boolean(f.crop))
        .map((f, i) => ({ id: f.id ?? i, crop: f.crop as string, name: "", relation: RELATION_LABELS[0], status: "idle" }));
      setFaces(cards);
    } catch (err) {
      setFaces([]);
      setDetectError(err instanceof Error ? err.message : "Could not read this photo. Try another one.");
    } finally {
      setDetecting(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function updateFace(id: number, patch: Partial<FaceCard>) {
    setFaces((list) => (list ? list.map((f) => (f.id === id ? { ...f, ...patch } : f)) : list));
  }

  async function registerFace(card: FaceCard): Promise<boolean> {
    if (!albumId || !card.name.trim()) return false;
    updateFace(card.id, { status: "saving", error: "" });
    try {
      const created = await createIdentity(Number(albumId), card.name.trim(), card.relation.toLowerCase());
      const ok = await attachFace(created.id, cropToFile(card.crop, card.id), `face-${card.id + 1}.jpg`);
      if (!ok) {
        updateFace(card.id, { status: "saved", error: "Saved, but the face photo did not upload." });
      } else {
        updateFace(card.id, { status: "saved" });
      }
      return true;
    } catch (err) {
      updateFace(card.id, { status: "idle", error: err instanceof Error ? err.message : "Could not register this person" });
      return false;
    }
  }

  async function registerOne(card: FaceCard) {
    setBusy(true);
    const ok = await registerFace(card);
    if (ok) setNotice(card.name.trim() + " registered.");
    load();
    setBusy(false);
  }

  async function registerAllNamed() {
    if (!faces) return;
    const todo = faces.filter((f) => f.status === "idle" && f.name.trim());
    if (todo.length === 0) return;
    setBusy(true);
    let done = 0;
    for (const card of todo) {
      if (await registerFace(card)) done += 1;
    }
    setNotice(done + (done === 1 ? " person" : " people") + " registered.");
    load();
    setBusy(false);
  }

  function skipFace(id: number) {
    setFaces((list) => (list ? list.filter((f) => f.id !== id) : list));
  }

  function clearPicked() {
    setFaces(null);
    setPickedFile(null);
    setPickedName("");
    setDetectError("");
    setPickedPreview((old) => {
      if (old) URL.revokeObjectURL(old);
      return "";
    });
  }

  function useWholePhoto() {
    if (!pickedFile) return;
    setPhoto(pickedFile);
    setManualOpen(true);
  }

  const openFaces = faces ? faces.filter((f) => f.status !== "saved") : [];
  const namedCount = faces ? faces.filter((f) => f.status === "idle" && f.name.trim()).length : 0;

  return (
    <FlowShell
      step="faces"
      albumId={albumId}
      headline="Register people, objects & places"
      lede="Name who and what the album must show. Slots are matched against this list."
      meta={`${people.length} people · ${places.length} objects & places`}
    >
      <style>{`
        .rf-drop{display:flex;align-items:center;gap:14px;width:100%;padding:16px;border:1.5px dashed rgba(67,56,202,.38);border-radius:16px;background:linear-gradient(180deg,#fff,#EEF0FF);cursor:pointer;text-align:left;transition:border-color .2s,box-shadow .2s}
        .rf-drop:hover,.rf-drop.over{border-color:#4338CA;box-shadow:0 8px 22px -12px rgba(67,56,202,.55)}
        .rf-drop:disabled{opacity:.55;cursor:not-allowed}
        .rf-drop .rf-ico{flex:0 0 auto;width:48px;height:48px;border-radius:14px;display:grid;place-items:center;color:#fff;background:linear-gradient(135deg,#4338CA,#6D5DF6)}
        .rf-drop .rf-txt{display:grid;gap:2px;min-width:0}
        .rf-drop .rf-txt b{font-size:15px;color:#1c1b19}
        .rf-drop .rf-txt small{font-size:12.5px;color:#6b6b76}
        .rf-status{display:flex;align-items:center;gap:10px;margin-top:12px;font-size:13.5px;color:#4b4b57}
        .rf-spin{width:18px;height:18px;border-radius:50%;border:2.5px solid rgba(67,56,202,.2);border-top-color:#4338CA;animation:rfspin .8s linear infinite}
        @keyframes rfspin{to{transform:rotate(360deg)}}
        .rf-faces{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px;margin-top:14px}
        .rf-face{display:grid;grid-template-columns:72px minmax(0,1fr);gap:12px;padding:12px;border:1px solid rgba(28,27,25,.1);border-radius:14px;background:#fff;align-items:start}
        .rf-face.saved{background:#F1FAF6;border-color:rgba(19,138,107,.3)}
        .rf-face img{width:72px;height:72px;object-fit:cover;border-radius:12px;background:#eee;display:block}
        .rf-face .rf-fields{display:grid;gap:8px;min-width:0}
        .rf-face .rf-actions{display:flex;gap:8px;flex-wrap:wrap}
        .rf-face .rf-actions .c-btn{flex:1 1 auto}
        .rf-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between;margin-top:12px}
        .rf-bar > b{flex:1 1 180px}
        .rf-manual{margin-top:14px;padding-top:12px;border-top:1px solid rgba(28,27,25,.08)}
        .rf-del{flex:0 0 auto;width:34px;height:34px;border-radius:10px;border:1px solid rgba(28,27,25,.1);background:#fff;color:#9B2C42;display:grid;place-items:center;cursor:pointer}
        .rf-del:hover{background:#FDECEF;border-color:rgba(208,74,98,.35)}
        .rf-del:disabled{opacity:.4;cursor:not-allowed}
        .rf-none{display:flex;gap:12px;align-items:center;margin-top:12px;padding:12px;border-radius:14px;background:#FBF4E8;border:1px solid #EBD9B6;color:#6E5326;font-size:13.5px}
        .rf-none img{width:56px;height:56px;object-fit:cover;border-radius:10px;flex:0 0 auto}
        .rf-drop{padding:14px}
        .rf-drop .rf-ico{width:44px;height:44px;border-radius:12px}
        .ro-form{display:grid;grid-template-columns:96px minmax(0,1fr);gap:12px;align-items:stretch}
        .ro-photo{min-width:0}
        .ro-upload{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;width:96px;height:100%;min-height:96px;padding:8px;border:1.5px dashed rgba(67,56,202,.4);border-radius:14px;background:#F6F6FF;color:#4338CA;font-size:12.5px;font-weight:600;cursor:pointer;text-align:center}
        .ro-upload:hover{border-color:#4338CA;background:#EEF0FF}
        .ro-upload:disabled{opacity:.5;cursor:not-allowed}
        .ro-preview{position:relative;width:96px;height:100%;min-height:96px;border-radius:14px;overflow:hidden;background:#eee;border:1px solid rgba(28,27,25,.1)}
        .ro-preview img{width:100%;height:100%;object-fit:cover;display:block;position:absolute;inset:0}
        .ro-clear{position:absolute;top:5px;right:5px;width:24px;height:24px;border-radius:50%;border:0;background:rgba(20,20,24,.7);color:#fff;display:grid;place-items:center;cursor:pointer}
        .ro-change{position:absolute;left:0;right:0;bottom:0;border:0;padding:4px 0;background:rgba(20,20,24,.62);color:#fff;font-size:11.5px;font-weight:600;cursor:pointer}
        .ro-fields{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,120px);gap:8px;align-content:start;min-width:0}
        .ro-fields .c-btn{grid-column:1 / -1}
        .ro-thumb{flex:0 0 auto;width:40px;height:40px;border-radius:10px;object-fit:cover;background:#eee;display:block}
        .ro-thumb-empty{display:grid;place-items:center;color:#a3a3ad;background:#f3f3f6;border:1px dashed rgba(28,27,25,.14)}
        .ro-thumb-empty svg{width:18px;height:18px}
        .rf-face.saved{align-items:center;padding:8px 12px}
        .rf-face.saved img{width:52px;height:52px;border-radius:10px}
        .rf-face.saved{grid-template-columns:52px minmax(0,1fr)}
        @media (max-width:480px){
          .ro-fields{grid-template-columns:minmax(0,1fr) auto}
          .ro-fields .c-input{grid-column:1 / -1}
          .ro-fields .c-btn{grid-column:auto;min-width:84px}
          .ro-fields .c-select{padding:0 8px}
        }
        @media (max-width:480px){
          .rf-faces{grid-template-columns:minmax(0,1fr)}
          .rf-drop{padding:14px}
          .rf-bar .c-btn.solid{flex:1 1 auto}
        }
      `}</style>
      {!albumId ? <div className="c-note warn" style={{ marginBottom: 16 }}>Start from step 1 to create the album first.</div> : null}
      {error ? <div className="c-note err" style={{ marginBottom: 16 }}>{error}</div> : null}
      {notice ? <div className="c-note" style={{ marginBottom: 16 }} data-testid="register-notice">{notice}</div> : null}
      <div className="c-grid two" style={{ alignItems: "start" }}>
        <section className="c-card" data-testid="register-people">
          <h2>People</h2>
          <p className="sub">Upload a photo of one person or a group. Name each face found.</p>

          <button
            type="button"
            className={"rf-drop" + (dragOver ? " over" : "")}
            data-testid="face-upload"
            disabled={!albumId || detecting}
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => { e.preventDefault(); setDragOver(false); onPick(e.dataTransfer.files?.[0]); }}
          >
            <span className="rf-ico"><UploadIcon /></span>
            <span className="rf-txt">
              <b>Upload photo</b>
              <small>Individual or group</small>
            </span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            data-testid="face-upload-input"
            onChange={(e) => onPick(e.target.files?.[0])}
          />

          {detecting ? (
            <div className="rf-status" role="status" data-testid="face-detecting">
              <span className="rf-spin" aria-hidden="true" />
              <span>Detecting faces{pickedName ? " in " + pickedName : ""}...</span>
            </div>
          ) : null}

          {!detecting && faces && faces.length > 0 ? (
            <div data-testid="face-results">
              <div className="rf-bar">
                <b style={{ fontSize: 14 }}>
                  {faces.length === 1 ? "1 face found" : faces.length + " faces found"}
                </b>
                <button type="button" className="c-btn ghost sm" style={{ marginLeft: "auto" }} onClick={clearPicked}>Clear</button>
              </div>
              <div className="rf-faces">
                {faces.map((f, i) => (
                  <div key={f.id} className={"rf-face" + (f.status === "saved" ? " saved" : "")} data-testid="face-card">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={f.crop} alt={"Face " + (i + 1)} />
                    <div className="rf-fields">
                      {f.status === "saved" ? (
                        <span className="c-tag ok" style={{ justifySelf: "start" }}>Registered{f.name.trim() ? ": " + f.name.trim() : ""}</span>
                      ) : (
                        <>
                          <input
                            className="c-input"
                            placeholder={"Name of face " + (i + 1)}
                            aria-label={"Name of face " + (i + 1)}
                            value={f.name}
                            onChange={(e) => updateFace(f.id, { name: e.target.value })}
                          />
                          <select
                            className="c-select"
                            aria-label={"Relation of face " + (i + 1)}
                            value={f.relation}
                            onChange={(e) => updateFace(f.id, { relation: e.target.value })}
                          >
                            {RELATION_LABELS.map((r) => <option key={r}>{r}</option>)}
                          </select>
                          <div className="rf-actions">
                            <button type="button" className="c-btn solid sm" disabled={busy || f.status === "saving" || !f.name.trim()} onClick={() => registerOne(f)}>
                              {f.status === "saving" ? "Saving..." : "Register"}
                            </button>
                            <button type="button" className="c-btn sm" disabled={f.status === "saving"} onClick={() => skipFace(f.id)}>Skip</button>
                          </div>
                        </>
                      )}
                      {f.error ? <small style={{ color: "#9B2C42" }}>{f.error}</small> : null}
                    </div>
                  </div>
                ))}
              </div>
              {faces.length > 1 && openFaces.length > 0 ? (
                <div className="rf-bar">
                  
                  <button type="button" className="c-btn solid" data-testid="register-all" disabled={busy || namedCount === 0} onClick={registerAllNamed}>
                    Register all named{namedCount ? " (" + namedCount + ")" : ""}
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}

          {!detecting && faces && faces.length === 0 ? (
            <div className="rf-none" data-testid="face-none">
              {pickedPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={pickedPreview} alt="Uploaded photo" />
              ) : null}
              <div style={{ display: "grid", gap: 8, minWidth: 0 }}>
                <span>{detectError || "No faces found in this photo."}</span>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button type="button" className="c-btn sm" onClick={() => fileRef.current?.click()}>Try another photo</button>
                  {pickedFile && !detectError ? <button type="button" className="c-btn sm" onClick={useWholePhoto}>Use this photo anyway</button> : null}
                </div>
              </div>
            </div>
          ) : null}

          <div className="rf-manual">
            {!manualOpen ? (
              <button type="button" className="c-btn ghost sm" data-testid="manual-toggle" onClick={() => setManualOpen(true)}>
                Add without photo
              </button>
            ) : (
              <form className="c-grid" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,150px)", gap: 10 }} onSubmit={addPerson}>
                <input className="c-input" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
                <select className="c-select" value={relation} onChange={(e) => setRelation(e.target.value)}>
                  {RELATION_LABELS.map((r) => <option key={r}>{r}</option>)}
                </select>
                <label className="c-btn" style={{ justifyContent: "flex-start", fontWeight: 500, overflow: "hidden" }}>
                  {photo ? photo.name : "Attach a photo (optional)"}
                  <input type="file" accept="image/*" hidden onChange={(e) => setPhoto(e.target.files?.[0] || null)} />
                </label>
                <button className="c-btn solid" type="submit" disabled={busy || !name.trim() || !albumId}>Add person</button>
              </form>
            )}
          </div>

          <ul className="c-list" style={{ marginTop: 14 }} data-testid="people-list">
            {people.map((p) => (
              <li key={p.id}>
                <span className="grow">{p.label}</span>
                <span className="c-tag">{pretty(p.role_key)}</span>
                {p.has_centroid ? <span className="c-tag ok">Face</span> : null}
                <button
                  type="button"
                  className="rf-del"
                  aria-label={"Remove " + p.label}
                  title={"Remove " + p.label}
                  disabled={removing === p.id}
                  onClick={() => removeRow(p)}
                >
                  <TrashIcon />
                </button>
              </li>
            ))}
            {people.length === 0 ? <li><small>No people yet.</small></li> : null}
          </ul>
        </section>
        <section className="c-card" data-testid="register-places">
          <h2>Objects &amp; places</h2>
          <p className="sub">Stage, mandapam, decor, venue or any object a slot needs.</p>
          <form className="ro-form" onSubmit={addPlace}>
            <div className="ro-photo">
              {placePreview ? (
                <div className="ro-preview" data-testid="place-photo-preview">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={placePreview} alt="Selected photo" />
                  <button type="button" className="ro-clear" aria-label="Remove selected photo" title="Remove photo" onClick={clearPlacePhoto}>
                    <CloseIcon />
                  </button>
                  <button type="button" className="ro-change" onClick={() => placeFileRef.current?.click()}>Change</button>
                </div>
              ) : (
                <button type="button" className="ro-upload" data-testid="place-upload" disabled={!albumId} onClick={() => placeFileRef.current?.click()}>
                  <ImageIcon />
                  <span>Upload photo</span>
                </button>
              )}
              <input
                ref={placeFileRef}
                type="file"
                accept="image/*"
                hidden
                data-testid="place-upload-input"
                onChange={(e) => pickPlacePhoto(e.target.files?.[0])}
              />
            </div>
            <div className="ro-fields">
              <input className="c-input" placeholder="Name, e.g. Main stage" aria-label="Object or place name" value={place} onChange={(e) => setPlace(e.target.value)} />
              <select className="c-select" aria-label="Type" value={placeCat} onChange={(e) => setPlaceCat(e.target.value)}>
                {PLACE_CATEGORIES.map((r) => <option key={r}>{r}</option>)}
              </select>
              <button className="c-btn solid" type="submit" disabled={busy || !place.trim() || !albumId}>Add</button>
            </div>
          </form>
          <ul className="c-list" style={{ marginTop: 14 }} data-testid="places-list">
            {places.map((p) => (
              <li key={p.id}>
                {p.photo_preview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="ro-thumb" src={p.photo_preview} alt={p.label} data-testid="place-thumb" />
                ) : (
                  <span className="ro-thumb ro-thumb-empty" aria-hidden="true"><ImageIcon /></span>
                )}
                <span className="grow">{p.label}</span>
                <span className="c-tag">{pretty(p.role_key)}</span>
                <button
                  type="button"
                  className="rf-del"
                  aria-label={"Remove " + p.label}
                  title={"Remove " + p.label}
                  disabled={removing === p.id}
                  onClick={() => removeRow(p)}
                >
                  <TrashIcon />
                </button>
              </li>
            ))}
            {places.length === 0 ? <li><small>No objects or places yet.</small></li> : null}
          </ul>
        </section>
      </div>
    </FlowShell>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <RegisterInner />
    </Suspense>
  );
}

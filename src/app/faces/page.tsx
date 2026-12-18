"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { FlowShell } from "@/components/thoranam/FlowShell";
import { createIdentity, finalizeIdentityFromSamples, getIdentitySampleUploadUrl, listIdentities, sameOrigin } from "@/lib/api";
import { PLACE_CATEGORIES, RELATION_LABELS, isPlace } from "@/lib/eventCategories";

type Identity = { id: number; label: string; role_key?: string | null; has_centroid: boolean };

function pretty(key?: string | null) {
  const text = (key || "").replace(/^place:/, "").replace(/_/g, " ");
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : "—";
}

function RegisterInner() {
  const params = useSearchParams();
  const albumId = params.get("albumId");
  const [rows, setRows] = useState<Identity[]>([]);
  const [name, setName] = useState("");
  const [relation, setRelation] = useState(RELATION_LABELS[0]);
  const [photo, setPhoto] = useState<File | null>(null);
  const [place, setPlace] = useState("");
  const [placeCat, setPlaceCat] = useState(PLACE_CATEGORIES[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    if (!albumId) return;
    listIdentities(Number(albumId)).then((list) => setRows(list as Identity[])).catch(() => setRows([]));
  }, [albumId]);
  useEffect(load, [load]);

  const people = rows.filter((r) => !isPlace(r));
  const places = rows.filter(isPlace);

  async function addPerson(e: React.FormEvent) {
    e.preventDefault();
    if (!albumId || !name.trim()) return;
    setBusy(true);
    setError("");
    try {
      const created = await createIdentity(Number(albumId), name.trim(), relation.toLowerCase());
      if (photo) {
        const { upload_url, key } = await getIdentitySampleUploadUrl(Number(albumId), created.id, photo.name || "face.jpg");
        const put = await fetch(sameOrigin(upload_url), { method: "PUT", body: photo, headers: { "Content-Type": photo.type || "image/jpeg" } });
        if (put.ok) await finalizeIdentityFromSamples(Number(albumId), created.id, [key]);
        else setError("Saved " + name.trim() + ", but the face photo did not upload. Try adding it again.");
      }
      setName("");
      setPhoto(null);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not register this person");
    } finally {
      setBusy(false);
    }
  }

  async function addPlace(e: React.FormEvent) {
    e.preventDefault();
    if (!albumId || !place.trim()) return;
    setBusy(true);
    setError("");
    try {
      await createIdentity(Number(albumId), place.trim(), `place:${placeCat.toLowerCase()}`);
      setPlace("");
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not register this place");
    } finally {
      setBusy(false);
    }
  }

  return (
    <FlowShell
      step="faces"
      albumId={albumId}
      headline="Register people, objects & places"
      lede="Name who and what the album must show. Slots are matched against this list."
      meta={`${people.length} people · ${places.length} objects & places`}
    >
      {!albumId ? <div className="c-note warn" style={{ marginBottom: 16 }}>Start from step 1 to create the album first.</div> : null}
      {error ? <div className="c-note err" style={{ marginBottom: 16 }}>{error}</div> : null}
      <div className="c-grid two" style={{ alignItems: "start" }}>
        <section className="c-card" data-testid="register-people">
          <h2>People</h2>
          <p className="sub">Name and relation label. A face photo is optional.</p>
          <form className="c-grid" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,150px)", gap: 10 }} onSubmit={addPerson}>
            <input className="c-input" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
            <select className="c-select" value={relation} onChange={(e) => setRelation(e.target.value)}>
              {RELATION_LABELS.map((r) => <option key={r}>{r}</option>)}
            </select>
            <label className="c-btn ghost" style={{ justifyContent: "flex-start", fontWeight: 500 }}>
              {photo ? photo.name : "Face photo (optional)"}
              <input type="file" accept="image/*" hidden onChange={(e) => setPhoto(e.target.files?.[0] || null)} />
            </label>
            <button className="c-btn solid" type="submit" disabled={busy || !name.trim() || !albumId}>Add person</button>
          </form>
          <ul className="c-list" style={{ marginTop: 14 }}>
            {people.map((p) => (
              <li key={p.id}>
                <span className="grow">{p.label}</span>
                <span className="c-tag">{pretty(p.role_key)}</span>
                {p.has_centroid ? <span className="c-tag ok">Face</span> : null}
              </li>
            ))}
            {people.length === 0 ? <li><small>No people yet.</small></li> : null}
          </ul>
        </section>
        <section className="c-card" data-testid="register-places">
          <h2>Objects & places</h2>
          <p className="sub">Stage, mandapam, decor, venue or any object a slot needs.</p>
          <form className="c-grid" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,150px)", gap: 10 }} onSubmit={addPlace}>
            <input className="c-input" placeholder="Name, e.g. Main stage" value={place} onChange={(e) => setPlace(e.target.value)} />
            <select className="c-select" value={placeCat} onChange={(e) => setPlaceCat(e.target.value)}>
              {PLACE_CATEGORIES.map((r) => <option key={r}>{r}</option>)}
            </select>
            <span />
            <button className="c-btn solid" type="submit" disabled={busy || !place.trim() || !albumId}>Add</button>
          </form>
          <ul className="c-list" style={{ marginTop: 14 }}>
            {places.map((p) => (
              <li key={p.id}>
                <span className="grow">{p.label}</span>
                <span className="c-tag">{pretty(p.role_key)}</span>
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

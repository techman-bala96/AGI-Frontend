"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FlowShell } from "@/components/thoranam/FlowShell";
import {
  createSlotRule,
  getSlotRule,
  listAlbumSheets,
  listIdentities,
  updateSlotRule,
  type AlbumSheet,
} from "@/lib/api";
import { hrefFor } from "@/lib/flow";
import { slotDisplayLabel } from "@/lib/slotRequirements";

type Person = { id: number; label: string; role?: string };
type Level = "required" | "optional" | "off";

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

function briefOf(slot: AlbumSheet["slots"][number]) {
  const ins = slot.instructions || {};
  const brief = (ins.brief && typeof ins.brief === "object" ? ins.brief : ins) as Record<string, unknown>;
  const roles = (brief.must_include_roles as string[]) || (ins.must_include_roles as string[]) || [];
  return {
    text: String(ins.text || brief.free_text || ""),
    roles,
    min: brief.min_faces ?? ins.min_faces,
    max: brief.max_faces ?? ins.max_faces,
    scene: String(brief.scene_type || ins.scene_type || ""),
    kind: String(brief.sheet_kind || ins.sheet_kind || ""),
  };
}

function SlotsInner() {
  const router = useRouter();
  const albumId = useSearchParams().get("albumId");
  const [sheets, setSheets] = useState<AlbumSheet[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [levels, setLevels] = useState<Record<string, Level>>({});
  const [active, setActive] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!albumId) return;
    (async () => {
      try {
        const [s, ids] = await Promise.all([
          listAlbumSheets(Number(albumId)),
          listIdentities(Number(albumId)),
        ]);
        setSheets(s);
        setPeople(ids.map((p) => ({ id: p.id, label: p.label, role: (p as { role_key?: string }).role_key || "" })));
        const first = s[0]?.slots[0]?.id ?? null;
        setActive(first);
        const next: Record<string, Level> = {};
        for (const sheet of s) {
          for (const slot of sheet.slots) {
            const rule = await getSlotRule(slot.id).catch(() => null);
            const stored = (rule?.logic_json?.face_levels as Array<{ identity_id: number; level: Level }> | undefined) || [];
            const required = new Set<number>(rule?.must_include || []);
            for (const p of ids) {
              const hit = stored.find((f) => f.identity_id === p.id);
              next[`${slot.id}:${p.id}`] = hit?.level || (required.has(p.id) ? "required" : "off");
            }
          }
        }
        setLevels(next);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not load slots");
      } finally {
        setLoading(false);
      }
    })();
  }, [albumId]);

  function setLevel(slotId: number, personId: number, level: Level) {
    setLevels((m) => ({ ...m, [`${slotId}:${personId}`]: level }));
  }

  async function save() {
    if (!albumId) return;
    for (const sheet of sheets) {
      for (const slot of sheet.slots) {
        const faces = people
          .map((p) => ({ identity_id: p.id, level: levels[`${slot.id}:${p.id}`] || "off" }))
          .filter((f) => f.level !== "off");
        const must_include = faces.filter((f) => f.level === "required").map((f) => f.identity_id);
        const payload = { must_include, logic_json: { face_levels: faces } };
        const existing = await getSlotRule(slot.id).catch(() => null);
        if (existing?.id) await updateSlotRule(existing.id, payload);
        else if (faces.length) await createSlotRule({ slot_id: slot.id, ...payload });
      }
    }
    router.push(hrefFor("upload", albumId));
  }

  const flat = sheets.flatMap((sh) => sh.slots.map((slot) => ({ sheet: sh, slot })));
  const current = flat.find((x) => x.slot.id === active) || flat[0];

  return (
    <FlowShell
      step="slots"
      albumId={albumId}
      kicker="Step 06 · Slot rules"
      headline="Who must be in *each* photo hole?"
      lede="Required or Optional is chosen from the face registry. The catalog already says which roles and how many faces each hole expects."
      onNext={save}
      nextDisabled={!albumId || loading}
      meta={loading ? "Loading" : `${flat.length} slots`}
    >
      {error ? <div className="note">{error}</div> : null}
      {!loading && flat.length === 0 ? (
        <div className="note">No slots yet. Choose a catalog template in Gambits first. Slot content is created from that template.</div>
      ) : null}
      {current ? (
        <div className="slotwrap">
          <div>
            <div className="spreadbig" style={{ background: "#efe8dc", border: "1px solid rgba(243,238,230,.2)" }}>
              {flat.filter((x) => x.sheet.id === current.sheet.id).map(({ slot }) => (
                <button
                  key={slot.id}
                  type="button"
                  className={`slot ${slot.id === current.slot.id ? "act" : ""}`}
                  style={{ left: `${slot.x_pct || 0}%`, top: `${slot.y_pct || 0}%`, width: `${slot.width_pct || 10}%`, height: `${slot.height_pct || 10}%` }}
                  onClick={() => setActive(slot.id)}
                >
                  <b>{slotDisplayLabel(slot.slot_id_in_layout, briefOf(slot).text)}</b>
                </button>
              ))}
            </div>
            <div className="card pad" style={{ marginTop: 16 }}>
              <h2 className="h2" style={{ fontSize: 22 }}>From this template</h2>
              {(() => {
                const b = briefOf(current.slot);
                return (
                  <>
                    <p className="muted" style={{ marginTop: 8 }}>{b.text || "No instruction text on this slot."}</p>
                    <div className="chips" style={{ marginTop: 10 }}>
                      {b.kind ? <span className="chip">{b.kind}</span> : null}
                      {b.scene ? <span className="chip">{b.scene}</span> : null}
                      {b.roles.map((r) => <span key={r} className="chip req">{roleName(r)}</span>)}
                      {b.min != null ? <span className="chip">{String(b.min)}{b.max != null ? `–${b.max}` : ""} faces</span> : null}
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
          <div style={{ maxHeight: "70dvh", overflow: "auto" }}>
            {flat.map(({ sheet, slot }) => {
              const b = briefOf(slot);
              const on = slot.id === current.slot.id;
              return (
                <div key={slot.id} className={`srow ${on ? "act" : ""}`}>
                  <h4>
                    <button type="button" onClick={() => setActive(slot.id)}>{slotDisplayLabel(slot.slot_id_in_layout, b.text)}</button>
                    <span className="muted mono" style={{ fontSize: 11 }}>Sheet {sheet.order + 1}{b.kind ? ` · ${b.kind}` : ""}</span>
                  </h4>
                  <p className="muted" style={{ margin: "0 0 8px", fontSize: 13 }}>{b.text || "No catalog brief on this hole."}</p>
                  {(() => {
                    const fill = (slot.instructions?.fill || {}) as { warning?: string };
                    return fill.warning ? <p className="note" style={{ margin: "0 0 8px" }}>{fill.warning}</p> : null;
                  })()}
                  <div className="chips" style={{ marginBottom: 8 }}>
                    {b.roles.map((r) => <span key={r} className="chip req">{roleName(r)}</span>)}
                    {b.min != null ? <span className="chip">{String(b.min)}{b.max != null ? `–${String(b.max)}` : ""} faces</span> : null}
                  </div>
                  {on ? people.map((p) => {
                    const level = levels[`${slot.id}:${p.id}`] || "off";
                    return (
                      <div key={p.id} className="pp" style={{ marginBottom: 8 }}>
                        <span className="who">{p.label}{p.role ? `, ${p.role.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}` : ""}</span>
                        <span className="tri">
                          <button type="button" className={level === "required" ? "r" : ""} onClick={() => setLevel(slot.id, p.id, level === "required" ? "off" : "required")}>Required</button>
                          <button type="button" className={level === "optional" ? "o" : ""} onClick={() => setLevel(slot.id, p.id, level === "optional" ? "off" : "optional")}>Optional</button>
                        </span>
                      </div>
                    );
                  }) : null}
                </div>
              );
            })}
            {people.length === 0 ? <p className="muted">Register faces first. Only those people can be marked Required or Optional.</p> : null}
            <div className="note">Rules are saved when you continue to album photo upload.</div>
          </div>
        </div>
      ) : null}
    </FlowShell>
  );
}

export default function SlotsPage() {
  return <Suspense fallback={<div className="page">Loading…</div>}><SlotsInner /></Suspense>;
}

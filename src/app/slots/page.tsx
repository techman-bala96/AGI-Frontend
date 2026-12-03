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
import { slotChapter, slotTitle } from "@/lib/review/slotInfo";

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
        setError("The windows could not be loaded. Reload to try again.");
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

  const sheetIds = Array.from(new Set(flat.map((x) => x.sheet.id)));
  const sheetNo = current ? sheetIds.indexOf(current.sheet.id) + 1 : 1;
  const brief = current ? briefOf(current.slot) : null;
  const level = (slotId: number, personId: number): Level => levels[`${slotId}:${personId}`] || "off";

  return (
    <FlowShell
      step="slots"
      albumId={albumId}
      kicker="Step 06 · Slot rules"
      headline="Who must be in *each* photo window?"
      lede="Mark each person Required or Optional for a window. The catalog already says which roles and how many faces each window expects."
      onNext={save}
      nextDisabled={!albumId || loading}
      meta={loading ? "Reading the windows" : `${flat.length} windows`}
    >
      {error ? <div className="note state-error" role="alert" style={{ marginBottom: 12 }}>{error}</div> : null}
      {loading ? <div className="state loading-state" aria-busy="true"><span>Reading the windows</span></div> : null}
      {!loading && flat.length === 0 ? (
        <div className="state empty-state"><b>No windows yet</b><span>Choose a template in Gambits first. The windows and their briefs come from that template.</span></div>
      ) : null}
      {current && brief ? (
        <div className="sl">
          <div className="sl-stage">
            <div className="sl-tabs" role="tablist" aria-label="Spreads">
              {sheetIds.map((id, i) => (
                <button key={id} type="button" role="tab" aria-selected={id === current.sheet.id} className={id === current.sheet.id ? "on" : ""} onClick={() => setActive(flat.find((x) => x.sheet.id === id)!.slot.id)}>{String(i + 1).padStart(2, "0")}</button>
              ))}
            </div>
            <div className="sl-paper">
              {flat.filter((x) => x.sheet.id === current.sheet.id).map(({ slot }) => (
                <button
                  key={slot.id}
                  type="button"
                  className={`sl-win ${slot.id === current.slot.id ? "on" : ""}`}
                  style={{ left: `${slot.x_pct || 0}%`, top: `${slot.y_pct || 0}%`, width: `${slot.width_pct || 10}%`, height: `${slot.height_pct || 10}%` }}
                  onClick={() => setActive(slot.id)}
                  aria-label={slotTitle(slot.slot_id_in_layout)}
                >
                  <span>{slotTitle(slot.slot_id_in_layout)}</span>
                </button>
              ))}
              <i className="gb-fold" />
            </div>
            <p className="sl-cap">Spread {String(sheetNo).padStart(2, "0")} of {String(sheetIds.length).padStart(2, "0")} · click a window to set who must be in it</p>
          </div>
          <div className="sl-side">
            {flat.filter((x) => x.sheet.id === current.sheet.id).map(({ slot }) => {
              const b = briefOf(slot);
              const on = slot.id === current.slot.id;
              const fill = (slot.instructions?.fill || {}) as { warning?: string };
              return (
                <section key={slot.id} className={`sl-card ${on ? "on" : ""}`}>
                  <button type="button" className="sl-head" onClick={() => setActive(slot.id)}>
                    <span className="rs-label">{slotChapter(null, slot.slot_id_in_layout) || "Window"}{b.kind ? ` · ${b.kind}` : ""}</span>
                    <b>{slotTitle(slot.slot_id_in_layout)}</b>
                  </button>
                  <div className="chips">
                    {b.roles.map((r) => <span key={r} className="chip req">{roleName(r)}</span>)}
                    {b.min != null ? <span className="chip">{String(b.min)}{b.max != null && b.max !== b.min ? `–${String(b.max)}` : ""} faces</span> : null}
                  </div>
                  {b.text ? <p className="sl-text">{plain(b.text)}</p> : null}
                  {fill.warning ? <p className="sl-warn">{fill.warning}</p> : null}
                  {on ? (
                    people.length === 0 ? <p className="muted" style={{ margin: 0, fontSize: 13 }}>Register faces first. Only registered people can be marked Required or Optional.</p> : (
                      <div className="sl-people">
                        {people.map((p) => {
                          const lv = level(slot.id, p.id);
                          return (
                            <div key={p.id} className="sl-person">
                              <span>{p.label}{p.role ? <em>{roleName(p.role)}</em> : null}</span>
                              <span className="tri">
                                <button type="button" className={lv === "required" ? "r" : ""} onClick={() => setLevel(slot.id, p.id, lv === "required" ? "off" : "required")}>Required</button>
                                <button type="button" className={lv === "optional" ? "o" : ""} onClick={() => setLevel(slot.id, p.id, lv === "optional" ? "off" : "optional")}>Optional</button>
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )
                  ) : null}
                </section>
              );
            })}
            <p className="muted" style={{ fontSize: 12.5, margin: "4px 2px 0" }}>Rules are saved when you continue to the album photos.</p>
          </div>
        </div>
      ) : null}
    </FlowShell>
  );
}

/** Keeps the human part of a catalog brief and drops the machine tail ("People: ... Count ..."). */
function plain(text: string) {
  return text.replace(/\s*People:[\s\S]*$/, "").replace(/^Required ritual moment\.\s*/i, "").trim();
}

export default function SlotsPage() {
  return <Suspense fallback={<div className="page" />}><SlotsInner /></Suspense>;
}

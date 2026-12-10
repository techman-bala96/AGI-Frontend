"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import type { CatalogSlot, LayoutText } from "@/lib/api";
import { roleName } from "@/lib/review/slotInfo";
import { canEditSlotBrief, loadCatalogBriefs, saveCatalogBrief, shotLabel, SHOT_CHOICES, type SlotBriefEdit } from "@/lib/slotBrief";
import { labelSpot, maskClip, useDesignImage } from "@/lib/designArt";

export type RegistryPerson = { label: string; role_key?: string | null };

function peopleFor(roles: string[], people: RegistryPerson[]) {
  if (!roles.length) return [];
  return roles.map((role) => {
    const named = people.filter((p) => p.role_key === role).map((p) => p.label);
    return named.length ? named.join(", ") : roleName(role);
  });
}

function windowOrder(slots: CatalogSlot[]) {
  return slots
    .map((slot, i) => ({ slot, i }))
    .sort((a, b) => a.slot.y_pct - b.slot.y_pct || a.slot.x_pct - b.slot.x_pct || a.i - b.i);
}

function fromSlot(slot: CatalogSlot, override?: SlotBriefEdit): SlotBriefEdit {
  return {
    shot_type: override?.shot_type || slot.shot_type || slot.scene_type || "photo",
    requirement: (override?.requirement || slot.requirement || "optional").toLowerCase() === "required" ? "required" : "optional",
    must_include_roles: override?.must_include_roles || slot.must_include_roles || [],
    notes: override?.notes || "",
  };
}

type Props = {
  slots?: CatalogSlot[] | null;
  texts?: LayoutText[] | null;
  width?: number | null;
  height?: number | null;
  orientation?: string | null;
  people?: RegistryPerson[];
  detail?: boolean;
  className?: string;
  label?: string;
  templateId?: string | null;
  role?: string | null;
  /** The template's own artwork. When it loads, the page looks exactly like the PSD. */
  designUrl?: string | null;
};

type Tip = { n: number; slotId: string; brief: SlotBriefEdit; x: number; y: number; pinned: boolean };

/**
 * Album page. With the template's artwork it shows the real design and the empty photo areas
 * exactly as drawn; otherwise a cream page. Windows show only their number until hover or click.
 */
export function BlankSpread({
  slots = [],
  texts = [],
  width,
  height,
  orientation,
  people = [],
  detail = false,
  className = "",
  label,
  templateId,
  role,
  designUrl,
}: Props) {
  const design = useDesignImage(designUrl);
  const list = slots || [];
  const notes = texts || [];
  const landscape = String(orientation || "landscape").toLowerCase() !== "portrait";
  const ratio = width && height ? `${width} / ${height}` : landscape ? "2 / 1" : "1 / 2";
  const ordered = windowOrder(list);
  const compact = !detail;
  const canEdit = canEditSlotBrief(role);
  const [overrides, setOverrides] = useState<Record<string, SlotBriefEdit>>({});
  const [tip, setTip] = useState<Tip | null>(null);
  const uid = useId();
  const closeTimer = useRef<number | null>(null);
  function keepTip() {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
  }
  function hideTipSoon() {
    keepTip();
    closeTimer.current = window.setTimeout(() => setTip((cur) => (cur && !cur.pinned ? null : cur)), 180);
  }

  useEffect(() => {
    if (templateId) setOverrides(loadCatalogBriefs(templateId));
  }, [templateId]);

  useEffect(() => {
    if (!tip) return;
    function onKey(e: KeyboardEvent) { if (e.key === "Escape") setTip(null); }
    function onDown(e: MouseEvent) {
      const t = e.target as HTMLElement | null;
      if (t?.closest?.(`[data-slot-tip="${uid}"]`) || t?.closest?.(`[data-slot-win="${uid}"]`)) return;
      setTip(null);
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onDown);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("mousedown", onDown); };
  }, [tip, uid]);

  const root: CSSProperties = { position: "relative", width: "100%", height: detail ? "auto" : "100%", aspectRatio: ratio, overflow: "hidden", background: "#C9BEAE", display: "block" };
  const paper: CSSProperties = { position: "absolute", inset: 0, background: "#F3EEE6", boxShadow: "inset 0 0 0 1px rgba(80,60,40,.08)" };
  const margin: CSSProperties = { position: "absolute", inset: "2.4%", border: "1px dashed rgba(80,60,40,.18)", pointerEvents: "none" };
  const gutter: CSSProperties = landscape
    ? { position: "absolute", left: "50%", top: 0, bottom: 0, width: 12, transform: "translateX(-50%)", background: "linear-gradient(90deg,transparent,rgba(70,50,30,.16) 45%,rgba(255,255,255,.35) 55%,transparent)", pointerEvents: "none" }
    : { position: "absolute", top: "50%", left: 0, right: 0, height: 12, transform: "translateY(-50%)", background: "linear-gradient(180deg,transparent,rgba(70,50,30,.16) 45%,rgba(255,255,255,.35) 55%,transparent)", pointerEvents: "none" };

  function placeTip(n: number, slot: CatalogSlot, el: HTMLElement, pinned: boolean) {
    const r = el.getBoundingClientRect();
    const brief = fromSlot(slot, overrides[slot.slot_id]);
    const tw = 300;
    const th = canEdit ? 360 : 220;
    let x = r.left + 16;
    let y = r.top + 36;
    if (x + tw > window.innerWidth - 8) x = window.innerWidth - tw - 8;
    if (y + th > window.innerHeight - 8) y = Math.max(56, window.innerHeight - th - 8);
    if (x < 8) x = 8;
    if (y < 56) y = 56;
    setTip({ n, slotId: slot.slot_id, brief, x, y, pinned });
  }

  function save(brief: SlotBriefEdit) {
    if (!canEdit || !templateId || !tip) return;
    saveCatalogBrief(templateId, tip.slotId, brief);
    setOverrides((cur) => ({ ...cur, [tip.slotId]: brief }));
    setTip({ ...tip, brief });
  }

  return (
    <div className={`blank-spread ${detail ? "detail" : "compact"} ${landscape ? "land" : "port"} ${className}`.trim()} style={root} role="img" aria-label={label || "Blank album spread"}>
      <div className={`bs-paper ${design ? "design" : ""}`.trim()} style={design ? { ...paper, background: "#fff" } : paper}>
        {design ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="bs-design" data-testid="template-design" src={design} alt="" draggable={false} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "fill", pointerEvents: "none", userSelect: "none" }} />
        ) : null}
        {design ? null : <i className="bs-margin" style={margin} aria-hidden="true" />}
        {design ? null : <i className={`bs-gutter ${landscape ? "v" : "h"}`} style={gutter} aria-hidden="true" />}
        {(design ? [] : notes).map((t, i) =>
          t.kind === "folio" ? (
            <span key={`f-${i}`} className="bs-folio" style={{ position: "absolute", left: `${t.x_pct}%`, top: `${t.y_pct}%`, width: `${t.w_pct}%`, height: `${t.h_pct}%`, display: "flex", alignItems: "flex-end", justifyContent: t.align === "right" ? "flex-end" : "flex-start", fontFamily: "ui-monospace, monospace", fontSize: compact ? 8 : 11, letterSpacing: "0.14em", color: "#8A7A68" }}>{t.text || "00"}</span>
          ) : (
            <span key={`t-${i}`} className="bs-title" style={{ position: "absolute", left: `${t.x_pct}%`, top: `${t.y_pct}%`, width: `${t.w_pct}%`, height: `${t.h_pct}%`, display: "flex", flexDirection: "column", justifyContent: "center", color: "#2A211C", pointerEvents: "none", overflow: "hidden" }}>
              <em style={{ fontFamily: "Georgia, serif", fontStyle: "italic", fontWeight: 400, fontSize: compact ? 16 : 32, lineHeight: 1 }}>{t.text || "Title"}</em>
            </span>
          )
        )}
        {ordered.map(({ slot }, n) => {
          const on = tip?.n === n + 1;
          const clip = design ? maskClip(slot.mask) : undefined;
          const spot = design ? labelSpot(slot.mask) : null;
          return (
          <div
            key={`${slot.slot_id}-${n}`}
            className="bs-win"
            data-slot-win={uid}
            data-testid={`slot-win-${n + 1}`}
            aria-label={`Window ${String(n + 1).padStart(2, "0")}`}
            style={{
              position: "absolute",
              left: `${slot.x_pct}%`, top: `${slot.y_pct}%`, width: `${slot.width_pct}%`, height: `${slot.height_pct}%`,
              zIndex: slot.z_index || n,
              ...(design
                ? { background: on ? "rgba(246,185,59,.28)" : "transparent", border: "none", clipPath: clip, outline: on && !clip ? "2px solid #F6B93B" : undefined, outlineOffset: -2 }
                : { background: "repeating-linear-gradient(135deg,#EDE6D8 0 8px,#E6DED0 8px 16px)", border: on ? "1.5px solid #2A211C" : "1px solid rgba(70,52,36,.45)" }),
              boxSizing: "border-box",
              overflow: "hidden",
              cursor: "pointer",
            }}
            onPointerEnter={(e) => { keepTip(); if (tip?.pinned) return; placeTip(n + 1, slot, e.currentTarget, false); }}
            onPointerLeave={() => hideTipSoon()}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              placeTip(n + 1, slot, e.currentTarget, true);
            }}
          >
            <b
              className="bs-num"
              style={design
                ? { position: "absolute", top: spot ? spot.top : 5, left: spot ? spot.left : 6, marginTop: spot ? 0 : undefined, fontFamily: "ui-monospace, monospace", fontSize: compact ? 10 : 13, letterSpacing: "0.06em", color: "#2A211C", fontWeight: 700, background: "rgba(255,255,255,.88)", borderRadius: 999, padding: compact ? "1px 5px" : "2px 7px", lineHeight: 1.2 }
                : { position: "absolute", top: 5, left: 6, fontFamily: "ui-monospace, monospace", fontSize: compact ? 11 : 14, letterSpacing: "0.08em", color: "#6A5A48", fontWeight: 600 }}
            >{String(n + 1).padStart(2, "0")}</b>
          </div>
          );
        })}
      </div>
      {tip && typeof document !== "undefined" ? createPortal(
        <div
          data-slot-tip={uid}
          data-testid="slot-brief-tip"
          className="slot-brief-tip"
          style={{ position: "fixed", left: tip.x, top: tip.y, zIndex: 80 }}
          onClick={(e) => e.stopPropagation()}
          onPointerEnter={keepTip}
          onPointerLeave={hideTipSoon}
        >
          <SlotBriefForm
            n={tip.n}
            brief={tip.brief}
            people={people}
            canEdit={canEdit}
            catalog
            onChange={save}
            onClose={() => setTip(null)}
          />
        </div>,
        document.body
      ) : null}
    </div>
  );
}

export function SlotBriefForm({
  n, brief, people, canEdit, catalog, onChange, onClose,
}: {
  n: number;
  brief: SlotBriefEdit;
  people: RegistryPerson[];
  canEdit: boolean;
  catalog?: boolean;
  onChange: (b: SlotBriefEdit) => void;
  onClose: () => void;
}) {
  const who = peopleFor(brief.must_include_roles, people);
  return (
    <div className="slot-brief-card">
      <header>
        <span>Window {String(n).padStart(2, "0")}</span>
        <button type="button" aria-label="Close" onClick={onClose}>×</button>
      </header>
      {canEdit ? (
        <>
          <label>Shot type
            <select value={brief.shot_type} onChange={(e) => onChange({ ...brief, shot_type: e.target.value })}>
              {SHOT_CHOICES.map((s) => <option key={s} value={s}>{shotLabel(s)}</option>)}
              {SHOT_CHOICES.includes(brief.shot_type as typeof SHOT_CHOICES[number]) ? null : <option value={brief.shot_type}>{shotLabel(brief.shot_type)}</option>}
            </select>
          </label>
          <fieldset>
            <legend>This window is</legend>
            <label><input type="radio" name={`req-${n}`} checked={brief.requirement === "required"} onChange={() => onChange({ ...brief, requirement: "required" })} /> Required</label>
            <label><input type="radio" name={`req-${n}`} checked={brief.requirement === "optional"} onChange={() => onChange({ ...brief, requirement: "optional" })} /> Optional</label>
          </fieldset>
          <label>People (roles, comma separated)
            <input value={brief.must_include_roles.join(", ")} onChange={(e) => onChange({ ...brief, must_include_roles: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} placeholder="bride, groom" />
          </label>
          <label>Edit notes (non-destructive)
            <textarea rows={3} value={brief.notes} onChange={(e) => onChange({ ...brief, notes: e.target.value })} placeholder="Treatment or briefing notes. The layout is not changed." />
          </label>
          <p className="slot-brief-note">{catalog ? "Saved on this device. The catalog brief is not stored on the server yet." : "Saved with the album slot. Window size and place cannot be changed here."}</p>
        </>
      ) : (
        <>
          <p><b>{shotLabel(brief.shot_type)}</b> · {brief.requirement === "required" ? "Required" : "Optional"}</p>
          <p>{who.length ? who.join(" · ") : "Anyone from the event"}</p>
          {brief.notes ? <p className="slot-brief-notes">{brief.notes}</p> : <p className="slot-brief-note">No edit notes yet.</p>}
          <p className="slot-brief-note">Only an admin or studio owner can change this brief. The window itself cannot be moved or resized.</p>
        </>
      )}
    </div>
  );
}

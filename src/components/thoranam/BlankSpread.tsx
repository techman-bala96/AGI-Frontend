"use client";

import type { CatalogSlot, LayoutText } from "@/lib/api";
import { roleName } from "@/lib/review/slotInfo";

export type RegistryPerson = { label: string; role_key?: string | null };

const SHOT: Record<string, string> = {
  portrait: "Portrait",
  candid: "Candid",
  ritual: "Ritual",
  detail: "Detail",
  details_props: "Detail",
  venue: "Venue",
  thaali: "Thaali",
  close_up: "Close-up",
  wide: "Wide",
};

function shotLabel(raw?: string | null) {
  if (!raw) return "Photo";
  return SHOT[raw] || raw.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function peopleFor(slot: CatalogSlot, people: RegistryPerson[]) {
  const roles = slot.must_include_roles || [];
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

type Props = {
  slots?: CatalogSlot[] | null;
  texts?: LayoutText[] | null;
  width?: number | null;
  height?: number | null;
  orientation?: string | null;
  people?: RegistryPerson[];
  /** Larger type and a bit more room for the selected-template detail. */
  detail?: boolean;
  className?: string;
  label?: string;
};

/** Cream album page with empty numbered windows. No sample photographs. */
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
}: Props) {
  const list = slots || [];
  const notes = texts || [];
  const landscape = String(orientation || "landscape").toLowerCase() !== "portrait";
  const ratio = width && height ? `${width} / ${height}` : landscape ? "2 / 1" : "1 / 2";
  const ordered = windowOrder(list);

  return (
    <div className={`blank-spread ${detail ? "detail" : "compact"} ${landscape ? "land" : "port"} ${className}`.trim()} style={{ aspectRatio: ratio }} role="img" aria-label={label || "Blank album spread"}>
      <div className="bs-paper">
        <i className="bs-margin" aria-hidden="true" />
        <i className={`bs-gutter ${landscape ? "v" : "h"}`} aria-hidden="true" />
        {notes.map((t, i) =>
          t.kind === "folio" ? (
            <span key={`f-${i}`} className={`bs-folio ${t.align || ""}`} style={{ left: `${t.x_pct}%`, top: `${t.y_pct}%`, width: `${t.w_pct}%`, height: `${t.h_pct}%` }}>
              {t.text || "00"}
            </span>
          ) : (
            <span key={`t-${i}`} className={`bs-title ${t.align || ""}`} style={{ left: `${t.x_pct}%`, top: `${t.y_pct}%`, width: `${t.w_pct}%`, height: `${t.h_pct}%` }}>
              <em>{t.text || "Title"}</em>
              {t.sub ? <small>{t.sub}</small> : <small>Chapter title</small>}
            </span>
          )
        )}
        {ordered.map(({ slot }, n) => {
          const req = (slot.requirement || "").toLowerCase() === "required";
          const who = peopleFor(slot, people);
          return (
            <div
              key={`${slot.slot_id}-${n}`}
              className={`bs-win ${req ? "req" : "opt"}`}
              style={{ left: `${slot.x_pct}%`, top: `${slot.y_pct}%`, width: `${slot.width_pct}%`, height: `${slot.height_pct}%`, zIndex: slot.z_index || n }}
            >
              <b className="bs-num">{String(n + 1).padStart(2, "0")}</b>
              <span className="bs-shot">{shotLabel(slot.shot_type || slot.scene_type)}</span>
              <span className={`bs-mark ${req ? "req" : "opt"}`}>{req ? "Required" : "Optional"}</span>
              {who.length ? <span className="bs-people">{who.join(" · ")}</span> : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

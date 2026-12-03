"use client";

import type { CSSProperties } from "react";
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
  detail?: boolean;
  className?: string;
  label?: string;
};

/** Cream album page with empty numbered windows. No sample photographs.
 *  Visible styles live here so the layout still paints if a stylesheet is late or missing. */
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
  const compact = !detail;

  const root: CSSProperties = {
    position: "relative",
    width: "100%",
    height: detail ? "auto" : "100%",
    aspectRatio: ratio,
    overflow: "hidden",
    background: "#C9BEAE",
    display: "block",
  };
  const paper: CSSProperties = {
    position: "absolute",
    inset: 0,
    background: "#F3EEE6",
    boxShadow: "inset 0 0 0 1px rgba(80,60,40,.08)",
  };
  const margin: CSSProperties = {
    position: "absolute",
    inset: "2.4%",
    border: "1px dashed rgba(80,60,40,.18)",
    pointerEvents: "none",
  };
  const gutter: CSSProperties = landscape
    ? { position: "absolute", left: "50%", top: 0, bottom: 0, width: 12, transform: "translateX(-50%)", background: "linear-gradient(90deg,transparent,rgba(70,50,30,.16) 45%,rgba(255,255,255,.35) 55%,transparent)", pointerEvents: "none" }
    : { position: "absolute", top: "50%", left: 0, right: 0, height: 12, transform: "translateY(-50%)", background: "linear-gradient(180deg,transparent,rgba(70,50,30,.16) 45%,rgba(255,255,255,.35) 55%,transparent)", pointerEvents: "none" };

  return (
    <div className={`blank-spread ${detail ? "detail" : "compact"} ${landscape ? "land" : "port"} ${className}`.trim()} style={root} role="img" aria-label={label || "Blank album spread"}>
      <div className="bs-paper" style={paper}>
        <i className="bs-margin" style={margin} aria-hidden="true" />
        <i className={`bs-gutter ${landscape ? "v" : "h"}`} style={gutter} aria-hidden="true" />
        {notes.map((t, i) =>
          t.kind === "folio" ? (
            <span
              key={`f-${i}`}
              className={`bs-folio ${t.align || ""}`}
              style={{ position: "absolute", left: `${t.x_pct}%`, top: `${t.y_pct}%`, width: `${t.w_pct}%`, height: `${t.h_pct}%`, display: "flex", alignItems: "flex-end", justifyContent: t.align === "right" ? "flex-end" : "flex-start", fontFamily: "ui-monospace, monospace", fontSize: compact ? 8 : 11, letterSpacing: "0.14em", color: "#8A7A68" }}
            >
              {t.text || "00"}
            </span>
          ) : (
            <span
              key={`t-${i}`}
              className={`bs-title ${t.align || ""}`}
              style={{ position: "absolute", left: `${t.x_pct}%`, top: `${t.y_pct}%`, width: `${t.w_pct}%`, height: `${t.h_pct}%`, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: t.align === "center" ? "center" : "flex-start", color: "#2A211C", pointerEvents: "none", minWidth: 0, overflow: "hidden" }}
            >
              <em style={{ fontFamily: "Georgia, serif", fontStyle: "italic", fontWeight: 400, fontSize: compact ? 16 : 32, lineHeight: 1 }}>{t.text || "Title"}</em>
              {compact ? null : <small style={{ fontFamily: "ui-monospace, monospace", fontSize: 9, letterSpacing: "0.16em", textTransform: "uppercase", color: "#8A7A68", marginTop: 3 }}>{t.sub || "Chapter title"}</small>}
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
              style={{
                position: "absolute",
                left: `${slot.x_pct}%`,
                top: `${slot.y_pct}%`,
                width: `${slot.width_pct}%`,
                height: `${slot.height_pct}%`,
                zIndex: slot.z_index || n,
                display: "flex",
                flexDirection: "column",
                justifyContent: "flex-end",
                gap: 1,
                padding: compact ? "3px 5px" : "6px 8px",
                boxSizing: "border-box",
                background: "repeating-linear-gradient(135deg,#EDE6D8 0 8px,#E6DED0 8px 16px)",
                border: "1px solid rgba(70,52,36,.45)",
                color: "#3A2F26",
                overflow: "hidden",
                minWidth: 0,
              }}
            >
              <b className="bs-num" style={{ position: "absolute", top: 4, left: 5, fontFamily: "ui-monospace, monospace", fontSize: compact ? 10 : 12, letterSpacing: "0.08em", color: "#6A5A48", fontWeight: 600 }}>{String(n + 1).padStart(2, "0")}</b>
              <span className="bs-shot" style={{ fontFamily: "Georgia, serif", fontStyle: "italic", fontSize: compact ? 12 : 18, lineHeight: 1.1, color: "#2A211C" }}>{shotLabel(slot.shot_type || slot.scene_type)}</span>
              <span
                className={`bs-mark ${req ? "req" : "opt"}`}
                style={{
                  fontFamily: "ui-monospace, monospace",
                  fontSize: 8,
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  width: "fit-content",
                  padding: "1px 5px",
                  borderRadius: 999,
                  border: "1px solid rgba(70,52,36,.28)",
                  background: req ? "#2A211C" : "transparent",
                  color: req ? "#F3EEE6" : "#6A5A48",
                }}
              >
                {req ? "Required" : "Optional"}
              </span>
              {!compact && who.length ? <span className="bs-people" style={{ fontSize: 10, color: "#5A4A3A", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{who.join(" · ")}</span> : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

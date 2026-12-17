"use client";

import { useState } from "react";
import { slotTitle } from "@/lib/review/slotInfo";
import type { SlotRuleFile, SlotRuleView } from "@/lib/api";

/**
 * A template sheet: the clean PSD preview with one click target per visible slot shape.
 * Nothing is drawn until a slot is hovered or selected; then only that slot's outer edge is outlined.
 */
export function SlotSheet({
  file,
  image,
  selected,
  onSelect,
  tint,
}: {
  file: SlotRuleFile;
  image: React.ReactNode;
  selected: string | null;
  onSelect: (slot: SlotRuleView) => void;
  /** Optional colour laid over the template design (Review step). */
  tint?: string | null;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const aspect = file.canvas?.width && file.canvas.height ? `${file.canvas.width} / ${file.canvas.height}` : "28 / 15";
  const slots = file.slots.filter((s) => !s.visible?.hidden);
  return (
    <div className="rule-sheet" data-testid="rule-sheet" style={{ aspectRatio: aspect }}>
      {image}
      {tint ? <div className="c-tint" style={{ background: tint }} aria-hidden="true" /> : null}
      <svg className="rule-hits" viewBox="0 0 100 100" preserveAspectRatio="none">
        {[...slots]
          .sort((a, b) => (a.visible?.stack ?? 0) - (b.visible?.stack ?? 0))
          .map((item) => {
            const box = item.highlight;
            const d = item.visible?.path
              || "M" + box.x_pct + " " + box.y_pct + " H" + (box.x_pct + box.w_pct) + " V" + (box.y_pct + box.h_pct) + " H" + box.x_pct + " Z";
            return (
              <path
                key={item.slot_name}
                d={d}
                fillRule="evenodd"
                className={"rule-hit " + (item.slot_name === selected ? "on" : "")}
                role="button"
                tabIndex={0}
                aria-label={slotTitle(item.slot_name)}
                data-testid="slot-hit"
                data-slot={item.slot_name}
                onMouseEnter={() => setHover(item.slot_name)}
                onMouseLeave={() => setHover((cur) => (cur === item.slot_name ? null : cur))}
                onClick={() => onSelect(item)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelect(item);
                  }
                }}
              />
            );
          })}
        {slots
          .filter((item) => item.visible?.outline)
          .map((item) => {
            const on = item.slot_name === selected || item.slot_name === hover;
            const clip = "slot-clip-" + file.file_id + "-" + item.slot_name;
            return (
              <g key={"hl-" + item.slot_name} className={"rule-hl" + (on ? " on" : "")} data-hl={item.slot_name} pointerEvents="none">
                <defs>
                  <clipPath id={clip} clipPathUnits="userSpaceOnUse">
                    <path d={item.visible?.shown || item.visible?.outline || ""} clipRule="evenodd" />
                  </clipPath>
                </defs>
                <path className="rule-hl-tint" d={item.visible?.shown || ""} fillRule="evenodd" />
                <path className="rule-hl-line" d={item.visible?.outline || ""} fillRule="evenodd" clipPath={"url(#" + clip + ")"} />
              </g>
            );
          })}
      </svg>
    </div>
  );
}

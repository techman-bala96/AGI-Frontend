"use client";

import type { AlbumSheet } from "@/lib/api";
import { hrefFor } from "@/lib/flow";
import { briefOf, roleName, slotTitle } from "@/lib/review/slotInfo";

type Props = {
  albumId: string;
  status: string;
  sheets: AlbumSheet[];
  problems?: string[];
};

/**
 * The honest state of an album before print: what is filled, what is missing on which spread,
 * and the way to fix it by hand. A failed auto-fill is shown as work left, not as an error code.
 */
export function AlbumHealth({ albumId, status, sheets, problems = [] }: Props) {
  const all = sheets.flatMap((sheet, index) => sheet.slots.map((slot) => ({ slot, index })));
  const filled = all.filter(({ slot }) => slot.preview_url || slot.image_id).length;
  const missing = sheets
    .map((sheet, index) => ({
      index,
      open: sheet.slots.filter((slot) => !slot.preview_url && !slot.image_id),
    }))
    .filter((row) => row.open.length);
  const failed = String(status).toUpperCase() === "FAILED";
  const complete = all.length > 0 && missing.length === 0;
  const tone = complete ? "ok" : failed ? "bad" : "warn";
  const title = all.length === 0
    ? "No spreads laid out yet"
    : complete
      ? "Every window has a photo"
      : failed
        ? "Auto-fill could not finish this album"
        : `${all.length - filled} windows still need a photo`;
  const lede = all.length === 0
    ? "Choose a template in Gambits and place the photos. The spreads appear here."
    : complete
      ? "The album is ready for print files. Check each spread once in the review before you render."
      : `Auto-fill placed ${filled} of ${all.length} photos. It leaves a window open rather than place a photo that does not match its brief. Place the rest by hand in the review, spread by spread.`;

  return (
    <section className={`health tone-${tone}`} aria-label="Album status" data-testid="album-health">
      <div className="health-head">
        <span className={`pill tone-${tone}`}>{complete ? "Ready for print" : failed ? "Needs review" : all.length ? "In review" : "Not started"}</span>
        <h2>{title}</h2>
        <p>{lede}</p>
        {all.length ? (
          <div className="dash-meter" style={{ paddingTop: 4 }}>
            <div><b>{filled}</b><span> / {all.length} windows filled · {sheets.length - missing.length} of {sheets.length} spreads complete</span></div>
            <i><em style={{ width: `${(filled / all.length) * 100}%`, background: complete ? "var(--leaf)" : undefined }} /></i>
          </div>
        ) : null}
        {problems.length ? (
          <ul className="health-problems">{problems.slice(0, 3).map((p) => <li key={p}>{p}</li>)}</ul>
        ) : null}
        {!complete && all.length ? (
          <div className="health-cta">
            <a className="btn primary" href={`${hrefFor("template", albumId)}&sheet=${missing[0]?.index ?? 0}`}><span>Place the missing photos</span></a>
            <a className="btn" href={hrefFor("upload", albumId)}>Add more photos</a>
          </div>
        ) : null}
      </div>
      {missing.length ? (
        <div className="health-list">
          <span className="rs-label">Missing, spread by spread</span>
          <ol>
            {missing.map((row) => (
              <li key={row.index}>
                <a href={`${hrefFor("template", albumId)}&sheet=${row.index}`}>
                  <b>Spread {String(row.index + 1).padStart(2, "0")}</b>
                  <span className="health-slots">
                    {row.open.map((slot) => {
                      const brief = briefOf(slot.instructions);
                      const who = (brief.must_include_roles || []).map(roleName).join(", ");
                      return <span key={slot.id}>{slotTitle(slot.slot_id_in_layout, brief)}{who ? <em> · {who}</em> : null}</span>;
                    })}
                  </span>
                  <i aria-hidden>→</i>
                </a>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </section>
  );
}

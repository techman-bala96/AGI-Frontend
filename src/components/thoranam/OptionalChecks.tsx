"use client";

import { useState } from "react";
import type { AlbumCheck } from "@/lib/albumChecks";

/** Collapsed by default: a quiet list of optional things to look at in Edit. */
export function OptionalChecks({ checks, albumId }: { checks: AlbumCheck[]; albumId: string | null }) {
  const [open, setOpen] = useState(false);
  if (!checks.length) return null;
  return (
    <section className="c-card opt-checks" data-testid="optional-checks">
      <button type="button" className="opt-checks-toggle" aria-expanded={open} onClick={() => setOpen((v) => !v)} data-testid="optional-checks-toggle">
        <span>
          <b>Optional checks before printing ({checks.length})</b>
          <small>{checks.some((c) => c.empty) ? "A few windows need a photo. Everything else is placed." : "Everything is placed. These are small things you may want to glance at in Edit."}</small>
        </span>
        <i aria-hidden className={open ? "open" : ""}>⌄</i>
      </button>
      {open ? (
        <ul className="opt-checks-list">
          {checks.map((c) => (
            <li key={c.key} className={c.empty ? "empty" : ""}>
              <span className="opt-checks-label">{c.label}</span>
              <span className="opt-checks-tip">{c.tip}</span>
              <a className="opt-checks-go" href={"/editor?albumId=" + (albumId || "")}>Open in Edit</a>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

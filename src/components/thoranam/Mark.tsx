"use client";

import { useId } from "react";

/** Owner-approved Fanned Sheets mark. No letters. */
export function FannedSheets({ className = "", title }: { className?: string; title?: string }) {
  const uid = useId().replace(/:/g, "");
  const grad = `fg${uid}`;
  const mask = `fm${uid}`;
  return (
    <svg className={className} viewBox="0 0 96 96" fill="none" role={title ? "img" : "presentation"} aria-label={title} aria-hidden={title ? undefined : true}>
      <defs>
        <linearGradient id={grad} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="currentColor" />
          <stop offset="1" stopColor="currentColor" />
        </linearGradient>
        <mask id={mask}>
          <rect width="96" height="96" fill="#fff" />
          <path d="M42 40v20l16-10z" fill="#000" stroke="#000" strokeWidth="3" strokeLinejoin="round" />
        </mask>
      </defs>
      <rect x="14" y="22" width="50" height="58" rx="10" transform="rotate(-14 39 51)" stroke="currentColor" strokeWidth="6" opacity=".45" />
      <rect x="22" y="18" width="50" height="58" rx="10" transform="rotate(-4 47 47)" stroke="currentColor" strokeWidth="6" opacity=".75" />
      <rect x="30" y="16" width="52" height="60" rx="11" transform="rotate(7 56 46)" fill={`url(#${grad})`} />
    </svg>
  );
}

export function Lockup({ href = "/dashboard", compact = false }: { href?: string; compact?: boolean }) {
  return (
    <a className="lockup" href={href} aria-label="Album Generation Intelligence home">
      <span className="mark" style={{ color: "var(--paper)", width: 30, height: 30 }}>
        <FannedSheets />
      </span>
      <span className="wm">
        Album Generation
        <br />
        Intelligence
      </span>
      {compact ? null : null}
    </a>
  );
}

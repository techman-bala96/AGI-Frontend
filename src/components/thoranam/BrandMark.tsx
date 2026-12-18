"use client";

import { useId } from "react";

export function ThoranamFrameMark({
  className = "",
  title = "Album Intelligence",
  decorative = true,
}: {
  className?: string;
  title?: string;
  decorative?: boolean;
}) {
  const grad = useId();
  return (
    <svg
      viewBox="0 0 96 96"
      fill="none"
      className={className}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : title}
      aria-hidden={decorative ? true : undefined}
    >
      <defs>
        <linearGradient id={grad} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F6B93B" />
          <stop offset="1" stopColor="#E2462F" />
        </linearGradient>
      </defs>
      <rect x="9.5" y="17.5" width="77" height="65" rx="16" stroke="currentColor" strokeWidth="7" />
      <path
        transform="rotate(10 33 20)"
        d="M33 20C36.24 20.88 40.2 26.6 39.624 31.44C39.12 35.84 35.52 39.8 33 42C30.48 39.8 26.88 35.84 26.376 31.44C25.8 26.6 29.76 20.88 33 20z"
        fill={`url(#${grad})`}
      />
      <path
        d="M48 20C51.78 21.12 56.4 28.4 55.728 34.56C55.14 40.16 50.94 45.2 48 48C45.06 45.2 40.86 40.16 40.272 34.56C39.6 28.4 44.22 21.12 48 20z"
        fill={`url(#${grad})`}
      />
      <path
        transform="rotate(-10 63 20)"
        d="M63 20C66.24 20.88 70.2 26.6 69.624 31.44C69.12 35.84 65.52 39.8 63 42C60.48 39.8 56.88 35.84 56.376 31.44C55.8 26.6 59.76 20.88 63 20z"
        fill={`url(#${grad})`}
      />
      <path d="M63 58v14l12.5-7z" fill="#E2462F" stroke="#E2462F" strokeWidth="3.2" strokeLinejoin="round" />
    </svg>
  );
}

export function BrandMark(props: { className?: string; title?: string; decorative?: boolean }) {
  return <ThoranamFrameMark {...props} />;
}

export function BrandLockup({ href = "/dashboard", compact = false }: { href?: string; compact?: boolean }) {
  return (
    <a className="lockup" href={href} aria-label="Album Intelligence home">
      <span className="mark">
        <ThoranamFrameMark />
      </span>
      <span className="wm">
        <span className="wm-1">Album</span>{" "}
        <span className="wm-2">Intelligence</span>
      </span>
      {compact ? null : null}
    </a>
  );
}

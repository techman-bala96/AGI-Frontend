"use client";

/** Premium gold-stroke tool icons for Album Generation Intelligence editors. */

type IconProps = { className?: string; active?: boolean };

const stroke = (active?: boolean) => (active ? "#c4a35a" : "currentColor");

export function IconMove({ className = "h-4 w-4", active }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <path d="M12 3v18M3 12h18M7 7l5-4 5 4M7 17l5 4 5-4" stroke={stroke(active)} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconMarquee({ className = "h-4 w-4", active }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <rect x="4" y="4" width="16" height="16" stroke={stroke(active)} strokeWidth="1.6" strokeDasharray="3 2" />
    </svg>
  );
}

export function IconLasso({ className = "h-4 w-4", active }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <path d="M7 16c-2-2-2-6 1-8s7-1 8 2-1 7-4 8c-2 .7-4 0-5-2" stroke={stroke(active)} strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="8" cy="17" r="1.4" fill={stroke(active)} />
    </svg>
  );
}

export function IconCrop({ className = "h-4 w-4", active }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <path d="M7 3v14h14M17 21V7H3" stroke={stroke(active)} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconBrush({ className = "h-4 w-4", active }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <path d="M14.5 4.5l5 5-9.5 9.5H5v-5L14.5 4.5z" stroke={stroke(active)} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M12.5 6.5l5 5" stroke={stroke(active)} strokeWidth="1.6" />
    </svg>
  );
}

export function IconEraser({ className = "h-4 w-4", active }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <path d="M16 4l4 4-10 10H6l-2-2L16 4z" stroke={stroke(active)} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M5 18h14" stroke={stroke(active)} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function IconHeal({ className = "h-4 w-4", active }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <circle cx="12" cy="12" r="7" stroke={stroke(active)} strokeWidth="1.6" />
      <path d="M12 8v8M8 12h8" stroke={stroke(active)} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function IconClone({ className = "h-4 w-4", active }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <rect x="8" y="8" width="11" height="11" rx="1.5" stroke={stroke(active)} strokeWidth="1.6" />
      <path d="M6 16V6a1 1 0 011-1h10" stroke={stroke(active)} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function IconText({ className = "h-4 w-4", active }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <path d="M5 6h14M12 6v13M8 19h8" stroke={stroke(active)} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function IconHand({ className = "h-4 w-4", active }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <path d="M8 11V7a1 1 0 012 0v3m2-4v5m2-3v4m2-2v3a5 5 0 01-5 5H9a4 4 0 01-4-4v-4a1 1 0 012 0v2" stroke={stroke(active)} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconZoom({ className = "h-4 w-4", active }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <circle cx="11" cy="11" r="6" stroke={stroke(active)} strokeWidth="1.6" />
      <path d="M16 16l4 4M9 11h4M11 9v4" stroke={stroke(active)} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function IconTransform({ className = "h-4 w-4", active }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <rect x="5" y="5" width="14" height="14" stroke={stroke(active)} strokeWidth="1.6" />
      <path d="M5 5h2v2H5V5zm12 0h2v2h-2V5zM5 17h2v2H5v-2zm12 0h2v2h-2v-2z" fill={stroke(active)} />
    </svg>
  );
}

export function IconEye({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="2.5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function IconLock({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <rect x="5" y="11" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="1.5" />
      <path d="M8 11V8a4 4 0 018 0v3" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

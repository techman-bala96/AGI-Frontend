"use client";

import Link from "next/link";
import { BrowseShell } from "./BrowseShell";

/** Shared chrome for mid-flow steps (after Gambit pick). */
export function FlowChrome({
  children,
  albumId,
  stepLabel,
  title,
  subtitle,
  backHref,
  next,
}: {
  children: React.ReactNode;
  albumId: string;
  stepLabel: string;
  title: string;
  subtitle?: string;
  backHref: string;
  next?: React.ReactNode;
}) {
  return (
    <BrowseShell
      brandHref="/dashboard"
      nav={
        <nav className="flex items-center gap-3 text-sm text-white/50">
          <Link href={`/config?albumId=${albumId}`} className="hidden hover:text-white sm:inline">
            Event
          </Link>
          <span className="hidden text-white/25 sm:inline">·</span>
          <Link href={`/templates?albumId=${albumId}`} className="hidden hover:text-white sm:inline">
            Looks
          </Link>
          <span className="hidden text-white/25 sm:inline">·</span>
          <span className="font-medium text-[var(--browse-ember)]">{stepLabel}</span>
        </nav>
      }
      footer={next}
    >
      <div className="browse-rise px-4 pt-4 sm:px-8 sm:pt-6">
        <Link
          href={backHref}
          className="mb-4 inline-flex text-sm font-medium text-white/45 transition hover:text-white"
        >
          ← Back
        </Link>
        <h1 className="font-heading text-3xl font-extrabold tracking-tight text-white sm:text-4xl md:text-5xl">
          {title}
        </h1>
        {subtitle ? <p className="mt-2 max-w-xl text-base text-white/55 sm:text-lg">{subtitle}</p> : null}
      </div>
      <div className="browse-rise browse-rise-delay-1 mt-8 px-4 sm:mt-10 sm:px-8">{children}</div>
    </BrowseShell>
  );
}

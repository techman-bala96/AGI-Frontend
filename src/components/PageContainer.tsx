"use client";

import Link from "next/link";
import { WizardChrome } from "@/components/shell/WizardChrome";
import type { WizardStepId } from "@/lib/wizard-steps";

export function PageContainer({
  children,
  title,
  subtitle,
  backHref,
  albumId,
  step,
  wide,
  actions,
}: {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
  backHref?: string;
  albumId?: string | number | null;
  step?: WizardStepId;
  wide?: boolean;
  actions?: React.ReactNode;
}) {
  return (
    <div className="app-shell min-h-screen overflow-x-clip bg-[var(--background)] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className={`relative mx-auto ${wide ? "max-w-6xl" : "max-w-4xl"}`}>
        <div className="pointer-events-none absolute inset-x-0 -top-8 h-40 bg-[radial-gradient(ellipse_at_top,_rgba(13,148,136,0.12),_transparent_70%)]" />
        {(backHref || title) && (
          <header className="relative mb-6 sm:mb-8">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              {backHref ? (
                <Link
                  href={backHref}
                  className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm font-medium text-[var(--color-muted)] hover:text-[var(--foreground)]"
                >
                  ← Back
                </Link>
              ) : (
                <span />
              )}
              {actions}
            </div>
            <h1 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-2 max-w-3xl text-base text-[var(--color-muted)] sm:text-lg">
                {subtitle}
              </p>
            )}
          </header>
        )}
        {albumId != null && step && <WizardChrome albumId={albumId} current={step} />}
        <div className="relative">{children}</div>
      </div>
    </div>
  );
}

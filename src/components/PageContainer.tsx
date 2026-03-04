"use client";

import Link from "next/link";

export function PageContainer({
  children,
  title,
  subtitle,
  backHref,
}: {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
  backHref?: string;
}) {
  return (
    <div className="min-h-screen bg-[var(--background)] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto max-w-4xl">
        {(backHref || title) && (
          <header className="mb-6 sm:mb-8">
            {backHref && (
              <Link
                href={backHref}
                className="mb-3 inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-[var(--color-muted)] hover:text-[var(--foreground)]"
              >
                ← Back
              </Link>
            )}
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-2 text-base text-[var(--color-muted)] sm:text-lg">
                {subtitle}
              </p>
            )}
          </header>
        )}
        {children}
      </div>
    </div>
  );
}

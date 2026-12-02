"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { WIZARD_STEPS, type WizardStepId, stepIndex } from "@/lib/wizard-steps";

export function WizardChrome({
  albumId,
  current,
}: {
  albumId: string | number;
  current: WizardStepId;
}) {
  const currentIdx = stepIndex(current);
  const scrollerRef = useRef<HTMLOListElement>(null);
  const activeRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [current]);

  return (
    <nav aria-label="Album wizard steps" className="wizard-chrome relative mb-6">
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-6 bg-gradient-to-r from-[var(--background)] to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-6 bg-gradient-to-l from-[var(--background)] to-transparent" />
      <ol
        ref={scrollerRef}
        className="flex items-center gap-1 overflow-x-auto scroll-smooth px-1 pb-1 [-ms-overflow-style:none] [scrollbar-width:none] sm:gap-1.5 [&::-webkit-scrollbar]:hidden"
      >
        {WIZARD_STEPS.map((step, idx) => {
          const done = idx < currentIdx;
          const active = idx === currentIdx;
          const reachable = idx <= currentIdx;
          const className = active
            ? "border-teal-500 bg-teal-600 text-white shadow-sm"
            : done
              ? "border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-200"
              : "border-slate-200 bg-white/70 text-slate-400 dark:border-slate-700 dark:bg-slate-900/40";

          const chip = (
            <>
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-black/10 text-[10px] font-bold sm:h-6 sm:w-6 sm:text-xs">
                {idx + 1}
              </span>
              {/* Full labels only on xl+; short labels otherwise so 7 steps fit ~1280px */}
              <span className="hidden xl:inline">{step.label}</span>
              <span className="xl:hidden">{step.short}</span>
            </>
          );

          return (
            <li
              key={step.id}
              ref={active ? activeRef : undefined}
              className="flex shrink-0 items-center gap-1 sm:gap-1.5"
            >
              {reachable ? (
                <Link
                  href={step.href(albumId)}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-semibold transition hover:scale-[1.02] sm:px-3 sm:text-sm ${className}`}
                  aria-current={active ? "step" : undefined}
                >
                  {chip}
                </Link>
              ) : (
                <span
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-semibold sm:px-3 sm:text-sm ${className}`}
                >
                  {chip}
                </span>
              )}
              {idx < WIZARD_STEPS.length - 1 && (
                <span className="h-px w-2 shrink-0 bg-slate-300 dark:bg-slate-600 sm:w-3" aria-hidden />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

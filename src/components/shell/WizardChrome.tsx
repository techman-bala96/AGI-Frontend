"use client";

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

  return (
    <nav
      aria-label="Album wizard steps"
      className="wizard-chrome mb-6 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <ol className="flex min-w-max items-center gap-1 sm:gap-2">
        {WIZARD_STEPS.map((step, idx) => {
          const done = idx < currentIdx;
          const active = idx === currentIdx;
          const reachable = idx <= currentIdx;
          const className = active
            ? "border-teal-500 bg-teal-600 text-white shadow-sm"
            : done
              ? "border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-200"
              : "border-slate-200 bg-white/70 text-slate-400 dark:border-slate-700 dark:bg-slate-900/40";

          const inner = (
            <>
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-black/10 text-[10px] font-bold sm:h-6 sm:w-6 sm:text-xs">
                {idx + 1}
              </span>
              <span className="hidden sm:inline">{step.label}</span>
              <span className="sm:hidden">{step.short}</span>
            </>
          );

          return (
            <li key={step.id} className="flex items-center gap-1 sm:gap-2">
              {reachable ? (
                <Link
                  href={step.href(albumId)}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-semibold transition hover:scale-[1.02] sm:px-3 sm:text-sm ${className}`}
                  aria-current={active ? "step" : undefined}
                >
                  {inner}
                </Link>
              ) : (
                <span
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-semibold sm:px-3 sm:text-sm ${className}`}
                >
                  {inner}
                </span>
              )}
              {idx < WIZARD_STEPS.length - 1 && (
                <span className="h-px w-3 bg-slate-300 dark:bg-slate-600 sm:w-5" aria-hidden />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

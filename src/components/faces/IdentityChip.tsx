"use client";

import type { IdentityMeta } from "@/lib/identity-store";

export function IdentityChip({
  meta,
  labelFallback,
  selected,
  tone = "teal",
  onClick,
}: {
  meta?: IdentityMeta | null;
  labelFallback: string;
  selected?: boolean;
  tone?: "teal" | "amber" | "slate";
  onClick?: () => void;
}) {
  const crop = meta?.crops.find((c) => c.isPrimary) || meta?.crops[0];
  const name = meta?.displayName || labelFallback;
  const role = meta?.roleLabel;

  const selectedCls =
    tone === "amber"
      ? "border-amber-500 bg-amber-600 text-white"
      : tone === "slate"
        ? "border-slate-500 bg-slate-700 text-white"
        : "border-teal-500 bg-teal-600 text-white";

  const idleCls =
    "border-slate-200 bg-white text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100";

  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex max-w-full items-center gap-2 rounded-full border px-2 py-1.5 text-left text-sm transition hover:scale-[1.02] ${
        selected ? selectedCls : idleCls
      }`}
    >
      <span className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full bg-slate-200 ring-1 ring-black/5 dark:bg-slate-700">
        {crop?.src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={crop.src} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-[10px] font-bold text-slate-500">
            ?
          </span>
        )}
      </span>
      <span className="min-w-0">
        <span className="block truncate font-medium leading-tight">{name}</span>
        {role && (
          <span className={`block truncate text-[11px] leading-tight ${selected ? "opacity-90" : "text-slate-500"}`}>
            {role}
          </span>
        )}
      </span>
    </button>
  );
}

"use client";

/** Sleek secondary filter chips — orientation / size / dpi / bit — not form-heavy. */
export function FilterChips({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: string | number; label: string }[];
  value: string | number;
  onChange: (v: string | number) => void;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/40">
        {label}
      </span>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => {
          const active = o.value === value;
          return (
            <button
              key={String(o.value)}
              type="button"
              onClick={() => onChange(o.value)}
              className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium transition sm:text-sm ${
                active
                  ? "bg-[var(--studio-foil)] text-[#100e0c]"
                  : "bg-white/[0.06] text-white/70 ring-1 ring-white/10 hover:bg-white/[0.1] hover:text-white"
              }`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

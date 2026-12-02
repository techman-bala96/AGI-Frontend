"use client";

import { PreviewAnimation } from "@/components/PreviewAnimation";

type PosterTone = "ember" | "rose" | "slate" | "gold" | "ink";

const TONE_GRADIENT: Record<PosterTone, string> = {
  ember: "from-[#3a1a12] via-[#1a0e0c] to-[#0a0808]",
  rose: "from-[#3a2228] via-[#1c1218] to-[#0a080a]",
  slate: "from-[#1e2430] via-[#12161e] to-[#0a0b0e]",
  gold: "from-[#3a3018] via-[#1c1810] to-[#0c0a08]",
  ink: "from-[#141820] via-[#0e1016] to-[#08090c]",
};

/**
 * Large title poster for albums / Gambit sheets.
 * No admin card chrome — just a cinematic poster plane.
 */
export function PosterCard({
  title,
  meta,
  selected,
  onClick,
  previewImageUrl,
  previewFrames,
  previewSpriteUrl,
  previewFrameCount,
  tone = "ink",
  wide,
  badge,
  className = "",
}: {
  title: string;
  meta?: string;
  selected?: boolean;
  onClick?: () => void;
  previewImageUrl?: string | null;
  previewFrames?: string[];
  previewSpriteUrl?: string | null;
  previewFrameCount?: number;
  tone?: PosterTone;
  /** Wider landscape poster (default) vs taller title poster */
  wide?: boolean;
  badge?: string;
  className?: string;
}) {
  const hasFrames = previewFrames && previewFrames.length > 0;
  const hasSprite = previewSpriteUrl && (previewFrameCount ?? 0) > 1;
  const aspect = wide === false ? "aspect-[2/3]" : "aspect-video";

  return (
    <button
      type="button"
      onClick={onClick}
      className={`poster-card group relative shrink-0 cursor-pointer overflow-hidden rounded-sm text-left outline-none transition duration-300 ease-out hover:z-10 hover:scale-[1.04] focus-visible:ring-2 focus-visible:ring-[var(--browse-ember)] ${
        wide === false ? "w-[42vw] max-w-[220px] sm:w-[180px] md:w-[200px]" : "w-[78vw] max-w-[420px] sm:w-[320px] md:w-[380px]"
      } ${selected ? "ring-2 ring-[var(--browse-ember)] ring-offset-2 ring-offset-[var(--browse-bg)]" : ""} ${className}`}
    >
      <div className={`relative ${aspect} w-full overflow-hidden bg-gradient-to-br ${TONE_GRADIENT[tone]}`}>
        {hasFrames ? (
          <PreviewAnimation
            mode="frames"
            imageUrls={previewFrames}
            intervalMs={1600}
            animateOnHover
            className="h-full w-full"
          />
        ) : hasSprite ? (
          <PreviewAnimation
            mode="sprite"
            imageUrl={previewSpriteUrl}
            frameCount={previewFrameCount ?? 4}
            durationMs={2000}
            className="h-full w-full"
          />
        ) : previewImageUrl ? (
          <PreviewAnimation
            mode="static"
            imageUrl={previewImageUrl}
            className="h-full w-full transition-transform duration-500 ease-out group-hover:scale-105"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col justify-end p-4 sm:p-5">
            <div className="pointer-events-none absolute inset-0 opacity-40">
              <div className="absolute -right-8 -top-8 h-40 w-40 rounded-full bg-white/5 blur-2xl" />
              <div className="absolute bottom-0 left-0 h-24 w-full bg-gradient-to-t from-black/80 to-transparent" />
            </div>
            <p className="font-heading relative text-2xl font-extrabold leading-tight tracking-tight text-white sm:text-3xl">
              {title}
            </p>
          </div>
        )}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
        {badge ? (
          <span className="absolute left-2 top-2 rounded-sm bg-black/55 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white/90 backdrop-blur sm:left-3 sm:top-3">
            {badge}
          </span>
        ) : null}
        {(previewImageUrl || hasFrames || hasSprite) && (
          <div className="absolute inset-x-0 bottom-0 p-3 sm:p-4">
            <p className="font-heading text-base font-bold leading-snug text-white sm:text-lg">{title}</p>
            {meta ? <p className="mt-0.5 text-xs text-white/60 sm:text-sm">{meta}</p> : null}
          </div>
        )}
        {!previewImageUrl && !hasFrames && !hasSprite && meta ? (
          <p className="absolute bottom-3 left-4 right-4 text-xs text-white/55 sm:bottom-4 sm:left-5 sm:text-sm">
            {meta}
          </p>
        ) : null}
      </div>
    </button>
  );
}

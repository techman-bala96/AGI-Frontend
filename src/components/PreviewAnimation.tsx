"use client";

import { useState, useEffect, useRef } from "react";

/** Frame-by-frame: cycle through image URLs with crossfade. */
function FrameByFramePreview({
  imageUrls,
  intervalMs = 2000,
  animateOnHover = false,
  className = "",
}: {
  imageUrls: string[];
  intervalMs?: number;
  animateOnHover?: boolean;
  className?: string;
}) {
  const [index, setIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (imageUrls.length <= 1) return;
    const shouldRun = animateOnHover ? isHovered : true;
    if (!shouldRun) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }
    intervalRef.current = setInterval(() => {
      setIndex((i) => (i + 1) % imageUrls.length);
    }, intervalMs);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [imageUrls.length, intervalMs, animateOnHover, isHovered]);

  if (imageUrls.length === 0) return null;
  const src = imageUrls[index];

  return (
    <div
      className={`relative overflow-hidden ${className}`}
      onMouseEnter={() => animateOnHover && setIsHovered(true)}
      onMouseLeave={() => animateOnHover && setIsHovered(false)}
    >
      <img
        src={src}
        alt=""
        className="h-full w-full object-cover transition-opacity duration-500 ease-in-out"
        key={index}
      />
    </div>
  );
}

/** Sprite sheet: single image, horizontal strip, animate with CSS. */
function SpriteSheetPreview({
  imageUrl,
  frameCount,
  durationMs = 2000,
  className = "",
}: {
  imageUrl: string;
  frameCount: number;
  durationMs?: number;
  className?: string;
}) {
  return (
    <div
      className={`overflow-hidden ${className}`}
      style={{
        backgroundImage: `url(${imageUrl})`,
        backgroundSize: `${frameCount * 100}% 100%`,
        backgroundPosition: "0 0",
        animation: `sprite-frame ${durationMs}ms steps(${frameCount}) infinite`,
      }}
    />
  );
}

export type PreviewAnimationMode = "static" | "frames" | "sprite";

export function PreviewAnimation({
  mode = "static",
  imageUrl,
  imageUrls,
  frameCount = 4,
  intervalMs = 2000,
  durationMs = 2000,
  animateOnHover = false,
  className = "",
}: {
  mode?: PreviewAnimationMode;
  imageUrl?: string | null;
  imageUrls?: string[];
  frameCount?: number;
  intervalMs?: number;
  durationMs?: number;
  animateOnHover?: boolean;
  className?: string;
}) {
  if (mode === "frames" && imageUrls && imageUrls.length > 0) {
    return (
      <FrameByFramePreview
        imageUrls={imageUrls}
        intervalMs={intervalMs}
        animateOnHover={animateOnHover}
        className={className}
      />
    );
  }

  if (mode === "sprite" && imageUrl) {
    return (
      <SpriteSheetPreview
        imageUrl={imageUrl}
        frameCount={frameCount}
        durationMs={durationMs}
        className={className}
      />
    );
  }

  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt=""
        className={`h-full w-full object-cover transition-transform duration-300 ease-out ${className}`}
      />
    );
  }

  return null;
}

"use client";

import type { AlbumSheet, SlotRuleFile } from "@/lib/api";
import { mediaUrl } from "@/lib/api";
import { AuthThumb } from "./FileReport";

type Img = { id: number; preview_url?: string | null };

/**
 * One generated album sheet: the plain template, the template colour (only on
 * the design, never on photos) and every placed photo clipped to its slot's
 * real visible shape, framed with the crop the fill chose.
 */
export function AlbumSheetView({
  file,
  sheet,
  images,
  color,
  testId = "album-sheet",
}: {
  file: SlotRuleFile;
  sheet?: AlbumSheet | null;
  images: Img[];
  color: string | null;
  testId?: string;
}) {
  const W = Number(file.canvas?.width) || 2800;
  const H = Number(file.canvas?.height) || 1500;
  const byId = new Map(images.map((i) => [i.id, i]));
  const shapes = new Map(file.slots.map((s) => [s.slot_name, s]));
  const placed = (sheet?.slots || []).filter((s) => s.image_id && byId.get(s.image_id)?.preview_url);
  const key = "as-" + file.file_id + "-" + (sheet?.id ?? 0);
  const sx = W / 100;
  const sy = H / 100;
  return (
    <div className="rule-sheet album-sheet" data-testid={testId} data-filled={placed.length} style={{ aspectRatio: W + " / " + H }}>
      <AuthThumb url={file.thumbnail_url} alt="" className="cover" />
      {color ? (
        <svg className="c-tint" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <mask id={key + "-tint"} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
              <rect width="100" height="100" fill="#fff" />
              {file.slots.filter((s) => !s.visible?.hidden).map((s) => (
                <path key={s.slot_name} d={s.visible?.path || ""} fill="#000" fillRule="evenodd" />
              ))}
            </mask>
          </defs>
          <rect width="100" height="100" fill={color} mask={"url(#" + key + "-tint)"} />
        </svg>
      ) : null}
      <svg className="album-photos" viewBox={"0 0 " + W + " " + H} preserveAspectRatio="none" aria-label={placed.length + " photos placed"}>
        <defs>
          {placed.map((s) => {
            const shape = shapes.get(s.slot_id_in_layout);
            const d = shape?.visible?.path;
            return (
              <clipPath key={s.id} id={key + "-c" + s.id} clipPathUnits="userSpaceOnUse">
                {d ? <path d={d} transform={"scale(" + sx + " " + sy + ")"} fillRule="evenodd" /> : (
                  <rect x={(s.x_pct || 0) * sx} y={(s.y_pct || 0) * sy} width={(s.width_pct || 0) * sx} height={(s.height_pct || 0) * sy} />
                )}
              </clipPath>
            );
          })}
        </defs>
        {placed.map((s) => {
          const url = mediaUrl(byId.get(s.image_id!)!.preview_url);
          const bx = (s.x_pct || 0) * sx;
          const by = (s.y_pct || 0) * sy;
          const bw = (s.width_pct || 0) * sx;
          const bh = (s.height_pct || 0) * sy;
          const c = s.crop_data as { x?: number; y?: number; width?: number; height?: number } | null | undefined;
          const ok = c && Number(c.width) > 0 && Number(c.height) > 0;
          const iw = ok ? bw / (Number(c!.width) / 100) : bw;
          const ih = ok ? bh / (Number(c!.height) / 100) : bh;
          const ix = ok ? bx - (Number(c!.x) / 100) * iw : bx;
          const iy = ok ? by - (Number(c!.y) / 100) * ih : by;
          return (
            <g key={s.id} clipPath={"url(#" + key + "-c" + s.id + ")"} data-slot={s.slot_id_in_layout}>
              <image href={url} x={ix} y={iy} width={iw} height={ih} preserveAspectRatio={ok ? "none" : "xMidYMid slice"} />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

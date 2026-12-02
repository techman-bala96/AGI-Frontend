"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { getEventTypes, createAlbum, getAlbum, updateAlbum } from "@/lib/api";
import { BrowseShell } from "@/components/browse/BrowseShell";
import { PosterRail } from "@/components/browse/PosterRail";
import { PosterCard } from "@/components/browse/PosterCard";
import { useScrollReveal } from "@/components/browse/useScrollReveal";
import {
  ALL_CATALOG_EVENTS,
  buildEventRails,
  findCatalogEvent,
} from "@/lib/eventCatalog";

const ORIENTATIONS = [
  { value: "LANDSCAPE", label: "Landscape" },
  { value: "PORTRAIT", label: "Portrait" },
] as const;

export default function ConfigPage() {
  const router = useRouter();
  const railsRef = useScrollReveal<HTMLDivElement>();
  const [apiEvents, setApiEvents] = useState<Array<{ id: number; name: string }>>([]);
  const [eventTypeId, setEventTypeId] = useState<number>(1);
  const [orientation, setOrientation] = useState<"LANDSCAPE" | "PORTRAIT">("LANDSCAPE");
  const [bitDepth, setBitDepth] = useState(16);
  const [sheetCount, setSheetCount] = useState(20);
  const [albumSize, setAlbumSize] = useState("15x28");
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [editId, setEditId] = useState<number | null>(null);

  const rails = useMemo(() => buildEventRails(apiEvents), [apiEvents]);
  const selectedEvent =
    findCatalogEvent(eventTypeId) ||
    apiEvents.find((a) => a.id === eventTypeId) ||
    ALL_CATALOG_EVENTS.find((e) => e.id === eventTypeId);

  useEffect(() => {
    const p = new URLSearchParams(typeof window !== "undefined" ? window.location.search : "");
    const id = p.get("albumId");
    if (id) setEditId(parseInt(id, 10));
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const list = await getEventTypes();
        setApiEvents(list);
        if (list.length) setEventTypeId(list[0].id);
        else setEventTypeId(ALL_CATALOG_EVENTS[0]?.id ?? 1);
      } catch {
        setApiEvents([]);
        setEventTypeId(ALL_CATALOG_EVENTS[0]?.id ?? 1);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!editId) return;
    (async () => {
      try {
        const album = await getAlbum(editId);
        setEventTypeId(album.event_type_id);
        setOrientation(album.orientation as "LANDSCAPE" | "PORTRAIT");
        setBitDepth(album.bit_depth);
        setSheetCount(album.sheet_count);
        setAlbumSize(album.album_size || "15x28");
        setTitle(album.title || "");
      } catch {
        setError("Could not load this album");
      }
    })();
  }, [editId]);

  async function handleContinue() {
    setError("");
    setSaving(true);
    try {
      const albumTitle =
        title.trim() || `${selectedEvent?.name || "Event"} Album`;
      if (editId) {
        await updateAlbum(editId, {
          title: albumTitle,
          sheet_count: sheetCount,
          album_size: albumSize || undefined,
        });
        router.push(`/templates?albumId=${editId}`);
      } else {
        const res = await createAlbum({
          title: albumTitle,
          event_type_id: eventTypeId,
          orientation,
          bit_depth: bitDepth,
          sheet_count: sheetCount,
          album_size: albumSize || undefined,
        });
        router.push(`/templates?albumId=${res.id}`);
      }
    } catch {
      const demoId = editId || 1;
      router.push(`/templates?albumId=${demoId}&demo=1`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <BrowseShell
      variant="app"
      footer={
        <div className="browse-dock">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-white/50">
              {selectedEvent ? (
                <>
                  <span className="font-medium text-white">{selectedEvent.name}</span>
                  {"region" in selectedEvent && selectedEvent.region ? (
                    <>
                      <span className="mx-2 text-white/25">·</span>
                      <span>{selectedEvent.region}</span>
                    </>
                  ) : null}
                  <span className="mx-2 text-white/25">·</span>
                  {orientation === "LANDSCAPE" ? "Landscape" : "Portrait"}
                  <span className="mx-2 text-white/25">·</span>
                  {sheetCount} sheets
                </>
              ) : (
                "Pick an event to begin"
              )}
            </p>
            <button
              type="button"
              disabled={saving || !selectedEvent}
              onClick={handleContinue}
              className="cursor-pointer rounded-sm bg-[var(--studio-foil)] px-6 py-3 text-sm font-semibold text-[#100e0c] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {saving ? "Opening…" : "Choose look"}
            </button>
          </div>
        </div>
      }
    >
      <section className="browse-rise relative mb-8 min-h-[34vh] px-4 pt-6 sm:mb-10 sm:min-h-[40vh] sm:px-8">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="browse-hero-media absolute inset-0 bg-gradient-to-br from-[#3a2818] via-[#14161e] to-[#07080b]" />
          <div className="absolute inset-0 bg-gradient-to-r from-[var(--browse-bg)] via-[var(--browse-bg)]/75 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[var(--browse-bg)] via-transparent to-transparent" />
        </div>
        <div className="relative max-w-2xl pt-6 sm:pt-10">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--studio-foil)]">
            Step 1 · Event pack
          </p>
          <h1 className="font-heading mt-3 text-3xl font-extrabold leading-[1.05] tracking-tight text-[var(--studio-paper)] sm:text-5xl md:text-6xl">
            Every occasion, every state
          </h1>
          <p className="mt-4 max-w-lg text-base text-white/55 sm:text-lg">
            Wedding, Valaikappu, Upanayanam, housewarming, corporate, and more — pick the event pack, then Traditional or Candid studio looks.
          </p>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Album name (optional)"
            className="browse-field mt-6 max-w-md"
          />
        </div>
      </section>

      {error && (
        <div className="mx-4 mb-6 rounded-sm border border-red-500/30 bg-red-950/40 px-4 py-3 text-sm text-red-200 sm:mx-8">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-8 px-4 sm:px-8">
          {[1, 2].map((row) => (
            <div key={row}>
              <div className="browse-shimmer mb-4 h-7 w-48 rounded-sm" />
              <div className="flex gap-3 overflow-hidden">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="browse-shimmer h-56 w-40 shrink-0 rounded-sm" />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div ref={railsRef} className="browse-reveal space-y-10 pb-28">
          {rails.map((rail) => (
            <PosterRail key={rail.title} title={rail.title} subtitle={rail.subtitle}>
              {rail.events.map((ev) => (
                <PosterCard
                  key={`${rail.title}-${ev.id}-${ev.name}`}
                  title={ev.name}
                  meta={ev.region || "Event pack"}
                  wide={false}
                  tone={ev.tone}
                  selected={eventTypeId === ev.id}
                  badge={eventTypeId === ev.id ? "Selected" : undefined}
                  onClick={() => setEventTypeId(ev.id)}
                />
              ))}
            </PosterRail>
          ))}

          <section className="px-4 sm:px-8">
            <h2 className="font-heading text-lg font-bold text-white sm:text-xl">Fine tune</h2>
            <p className="mt-1 text-sm text-white/45">
              Orientation and sheet count — size &amp; dpi stay sleek filters on the next browse.
            </p>
            <div className="mt-5 flex flex-wrap gap-6">
              <div>
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/40">
                  Orientation
                </p>
                <div className="flex gap-2">
                  {ORIENTATIONS.map((o) => (
                    <button
                      key={o.value}
                      type="button"
                      onClick={() => setOrientation(o.value)}
                      className={`cursor-pointer rounded-full px-4 py-2 text-sm font-medium transition ${
                        orientation === o.value
                          ? "bg-white text-black"
                          : "bg-white/8 text-white/75 ring-1 ring-white/10 hover:bg-white/14"
                      }`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/40">
                  Sheets
                </p>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={sheetCount}
                  onChange={(e) => setSheetCount(Number(e.target.value) || 1)}
                  className="browse-field w-28"
                />
              </div>
            </div>
          </section>
        </div>
      )}
    </BrowseShell>
  );
}

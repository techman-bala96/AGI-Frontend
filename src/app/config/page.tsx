"use client";

import { useState, useEffect, useMemo, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getEventTypes, createAlbum, getAlbum, updateAlbum } from "@/lib/api";
import { StudioShell } from "@/components/browse/StudioShell";
import {
  ALL_CATALOG_EVENTS,
  buildEventRails,
  findCatalogEvent,
} from "@/lib/eventCatalog";

function lookQuery(look: string | null): string {
  const v = (look || "").toLowerCase();
  if (v === "traditional" || v === "candid" || v === "both") return `&look=${v}`;
  if (v === "combined" || v === "traditional_candid") return "&look=both";
  return "";
}

const ORIENTATIONS = [
  { value: "LANDSCAPE", label: "Landscape" },
  { value: "PORTRAIT", label: "Portrait" },
] as const;

function ConfigPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const look = searchParams.get("look");
  const [apiEvents, setApiEvents] = useState<Array<{ id: number; name: string }>>([]);
  const [eventTypeId, setEventTypeId] = useState<number>(1);
  const [orientation, setOrientation] = useState<"LANDSCAPE" | "PORTRAIT">("LANDSCAPE");
  const [bitDepth] = useState(16);
  const [sheetCount, setSheetCount] = useState(20);
  const [albumSize] = useState("15x28");
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [editId, setEditId] = useState<number | null>(null);
  const [filter, setFilter] = useState<"all" | "wedding" | "life" | "festive" | "work">("all");

  const rails = useMemo(() => buildEventRails(apiEvents), [apiEvents]);
  const flatEvents = useMemo(() => {
    const all = rails.flatMap((r) => r.events);
    if (filter === "all") return all;
    if (filter === "wedding")
      return all.filter((e) =>
        /wedding|reception|engagement|mehendi|haldi|sangeet|nikah|muhurtham|nichaya|ring|pre-wedding|post-wedding/i.test(
          e.name
        )
      );
    if (filter === "life")
      return all.filter((e) =>
        /baby|maternity|birthday|naming|annapras|valaik|seemanth|newborn|baptism|upanayan|house|griha|puberty|ear|retirement|anniversary|sashti|satha/i.test(
          e.name
        )
      );
    if (filter === "festive")
      return all.filter((e) => /festival|temple|pongal|diwali|community|faith/i.test(e.name));
    return all.filter((e) => /corporate|conference|school|college|other/i.test(e.name));
  }, [rails, filter]);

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
        setSheetCount(album.sheet_count);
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
      const albumTitle = title.trim() || `${selectedEvent?.name || "Event"} Album`;
      if (editId) {
        await updateAlbum(editId, {
          title: albumTitle,
          sheet_count: sheetCount,
          album_size: albumSize || undefined,
        });
        router.push(`/templates?albumId=${editId}${lookQuery(look)}`);
      } else {
        const res = await createAlbum({
          title: albumTitle,
          event_type_id: eventTypeId,
          orientation,
          bit_depth: bitDepth,
          sheet_count: sheetCount,
          album_size: albumSize || undefined,
        });
        router.push(`/templates?albumId=${res.id}${lookQuery(look)}`);
      }
    } catch {
      router.push(`/templates?albumId=${editId || 1}&demo=1${lookQuery(look)}`);
    } finally {
      setSaving(false);
    }
  }

  const chips = [
    { id: "all" as const, label: "All events" },
    { id: "wedding" as const, label: "Weddings" },
    { id: "life" as const, label: "Life & home" },
    { id: "festive" as const, label: "Festivals" },
    { id: "work" as const, label: "Corporate" },
  ];

  return (
    <StudioShell
      ctaHref="/templates"
      ctaLabel="Continue"
      footer={
        <div className="browse-dock !pl-4 lg:!pl-8">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-0 sm:px-2">
            <p className="text-sm text-white/45">
              {selectedEvent ? (
                <>
                  <span className="font-medium text-[var(--studio-paper)]">{selectedEvent.name}</span>
                  <span className="mx-2 text-white/20">·</span>
                  {orientation === "LANDSCAPE" ? "Landscape" : "Portrait"} · {sheetCount} sheets
                </>
              ) : (
                "Pick an event"
              )}
            </p>
            <button
              type="button"
              disabled={saving || !selectedEvent}
              onClick={handleContinue}
              className="cursor-pointer rounded-sm bg-[var(--studio-foil)] px-6 py-3 text-xs font-semibold uppercase tracking-[0.1em] text-[#100e0c] disabled:opacity-40"
            >
              {saving ? "Opening…" : "Continue to looks"}
            </button>
          </div>
        </div>
      }
    >
      <div className="browse-rise mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        <h1 className="font-display text-center text-4xl text-[var(--studio-foil)] sm:text-5xl md:text-6xl">
          Events
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-center text-sm text-white/50 sm:text-base">
          Curated Indian occasions. Beautiful albums. Intelligent storytelling.
        </p>
        <div className="studio-flourish mx-auto mt-5 max-w-md" aria-hidden />
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Album name (optional)"
          className="browse-field mx-auto mt-6 block max-w-md"
        />

        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {chips.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setFilter(c.id)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                filter === c.id
                  ? "bg-[var(--studio-foil)] text-[#100e0c]"
                  : "bg-white/[0.05] text-white/60 ring-1 ring-white/10"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="mx-auto mt-4 max-w-7xl px-4 text-sm text-red-300 sm:px-8">{error}</div>
      )}

      {loading ? (
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-3 px-4 py-10 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 lg:px-8">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="browse-shimmer h-16 rounded-sm" />
          ))}
        </div>
      ) : (
        <div className="browse-rise browse-rise-delay-1 mx-auto grid max-w-7xl grid-cols-2 gap-2.5 px-4 py-8 pb-28 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:grid-cols-5 lg:px-8 xl:grid-cols-6">
          {flatEvents.map((ev) => (
            <button
              key={`${ev.id}-${ev.name}`}
              type="button"
              onClick={() => setEventTypeId(ev.id)}
              className={`studio-gold-grid-card flex min-h-[4.5rem] cursor-pointer flex-col items-start justify-center rounded-sm px-3 py-3 text-left ${
                eventTypeId === ev.id ? "is-selected" : ""
              }`}
            >
              <span className="font-heading text-sm font-bold text-[var(--studio-foil)] sm:text-[15px]">
                {ev.name}
              </span>
              {ev.region ? (
                <span className="mt-1 text-[10px] uppercase tracking-wider text-white/35">{ev.region}</span>
              ) : null}
            </button>
          ))}
        </div>
      )}

      <div className="mx-auto flex max-w-7xl flex-wrap gap-4 px-4 pb-8 sm:px-8">
        <div>
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/35">Orientation</p>
          <div className="flex gap-2">
            {ORIENTATIONS.map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => setOrientation(o.value)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                  orientation === o.value
                    ? "bg-[var(--studio-foil)] text-[#100e0c]"
                    : "bg-white/[0.05] text-white/60 ring-1 ring-white/10"
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/35">Sheets</p>
          <input
            type="number"
            min={1}
            max={200}
            value={sheetCount}
            onChange={(e) => setSheetCount(Number(e.target.value) || 1)}
            className="browse-field w-24"
          />
        </div>
      </div>
    </StudioShell>
  );
}

export default function ConfigPage() {
  return (
    <Suspense fallback={null}>
      <ConfigPageContent />
    </Suspense>
  );
}

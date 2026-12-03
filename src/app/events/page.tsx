"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FlowShell } from "@/components/thoranam/FlowShell";
import { createAlbum, getAlbum, getEventTypes, updateAlbum } from "@/lib/api";
import { hrefFor } from "@/lib/flow";

type EventRow = { id: number; name: string; slug?: string; description?: string | null };

/** The 13 events the product ships. Extra API types stay hidden until the owner adds them. */
const PRODUCT_EVENTS: Array<{ slug: string; title: string; blurb: string; group: string }> = [
  { slug: "wedding", title: "Wedding", blurb: "Muhurtham, thali, saptapadi", group: "Wedding & rituals" },
  { slug: "reception", title: "Reception", blurb: "Stage, couple, families", group: "Wedding & rituals" },
  { slug: "engagement", title: "Engagement", blurb: "Nichayathartham · ring ceremony", group: "Wedding & rituals" },
  { slug: "baby-shower", title: "Baby shower", blurb: "Godh bharai · seemantham", group: "Family" },
  { slug: "valaikappu", title: "Valaikappu", blurb: "South Indian baby shower", group: "Family" },
  { slug: "birthday", title: "Birthday", blurb: "First birthday to sixtieth", group: "Milestones" },
  { slug: "corporate", title: "Corporate", blurb: "Conferences, launches, awards", group: "Corporate" },
  { slug: "maternity", title: "Maternity", blurb: "Pre-arrival shoot", group: "Family" },
  { slug: "retirement", title: "Retirement", blurb: "Farewell and felicitation", group: "Milestones" },
  { slug: "upanayanam", title: "Upanayanam", blurb: "Sacred thread ceremony", group: "Family" },
  { slug: "housewarming", title: "Housewarming", blurb: "Griha pravesam", group: "Family" },
  { slug: "anniversary", title: "Anniversary", blurb: "Silver, golden, every year", group: "Milestones" },
  { slug: "annaprasanam", title: "Annaprasanam", blurb: "First rice ceremony", group: "Family" },
];

function normSlug(value: string) {
  return value.toLowerCase().replace(/[\s_]+/g, "-");
}

function EventsInner() {
  const router = useRouter();
  const params = useSearchParams();
  const editId = params.get("albumId");
  const [events, setEvents] = useState<EventRow[]>([]);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("All");
  const [picked, setPicked] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const list = (await getEventTypes()) as EventRow[];
        setEvents(list);
        if (editId) {
          const album = await getAlbum(Number(editId));
          setPicked(album.event_type_id);
          setTitle(album.title || "");
        } else {
          const wedding = list.find((e) => normSlug(e.slug || e.name) === "wedding");
          if (wedding) setPicked(wedding.id);
        }
      } catch (e) {
        const raw = e instanceof Error ? e.message : "";
        setError(/failed to fetch|network|aborted/i.test(raw)
          ? "The studio could not reach the server. Check the connection and try again."
          : raw || "Could not load events");
      } finally {
        setLoading(false);
      }
    })();
  }, [editId]);

  const catalog = useMemo(() => {
    return PRODUCT_EVENTS.flatMap((product) => {
      const hit = events.find((e) => normSlug(e.slug || "") === product.slug || normSlug(e.name) === product.slug);
      if (!hit) return [];
      return [{ ...product, id: hit.id, name: hit.name }];
    });
  }, [events]);
  const chips = ["All", ...Array.from(new Set(PRODUCT_EVENTS.map((e) => e.group)))];
  const shown = useMemo(() => {
    return catalog.filter((e) => {
      const hit = !q || `${e.title} ${e.name} ${e.blurb}`.toLowerCase().includes(q.toLowerCase());
      return hit && (filter === "All" || e.group === filter);
    });
  }, [catalog, q, filter]);

  async function next() {
    if (!picked) throw new Error("Choose an event");
    const name = catalog.find((e) => e.id === picked)?.name || "Event";
    const albumTitle = title.trim() || `${name} album`;
    if (editId) {
      await updateAlbum(Number(editId), { title: albumTitle, event_type_id: picked });
      router.push(hrefFor("look", editId));
      return;
    }
    const created = await createAlbum({
      title: albumTitle,
      event_type_id: picked,
      orientation: "LANDSCAPE",
      bit_depth: 16,
      sheet_count: 1,
    });
    router.push(hrefFor("look", created.id));
  }

  return (
    <FlowShell
      step="events"
      albumId={editId}
      kicker="Step 02 · Event"
      headline="Which *event* are we making?"
      lede="Thirteen Indian events. The one you pick sets the catalog, the face roles and the slot briefs."
      onNext={next}
      nextDisabled={!picked || loading}
      meta={catalog.find((e) => e.id === picked)?.title || "Choose an event"}
    >
      {error ? <p className="note">{error}</p> : null}
      <div className="toolbar">
        <label className="input">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={`Search ${catalog.length || 13} events`}
            aria-label="Search events"
            style={{ background: "transparent", border: 0, color: "inherit", outline: "none", width: "100%" }}
          />
        </label>
        <input
          className="input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Album name"
          aria-label="Album name"
          style={{ color: "var(--paper)" }}
        />
        <div className="hscroll chips">
          {chips.map((c) => (
            <button key={c} type="button" className={`chip ${filter === c ? "on" : ""}`} onClick={() => setFilter(c)}>{c}</button>
          ))}
        </div>
      </div>
      {loading ? <div className="state loading-state"><span>Reading the calendar</span></div> : shown.length === 0 ? (
        <div className="state empty-state"><b>No events match</b><span>The list comes from the studio catalog.</span></div>
      ) : (
        <div className="events">
          {shown.map((e) => (
            <button
              key={e.id}
              type="button"
              className={`card ev tilt ${picked === e.id ? "sel" : ""}`}
              onClick={() => setPicked(e.id)}
            >
              <div className="ph-img ev-cover">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/covers/${e.slug}.jpg`} alt="" loading="lazy" decoding="async" />
              </div>
              {picked === e.id ? <div className="check">✓</div> : null}
              <div className="sheen" />
              <div className="body">
                <h3>{e.title}</h3>
                <p>{e.blurb}</p>
              </div>
            </button>
          ))}
        </div>
      )}
    </FlowShell>
  );
}

export default function EventsPage() {
  return (
    <Suspense fallback={<div className="page" />}>
      <EventsInner />
    </Suspense>
  );
}

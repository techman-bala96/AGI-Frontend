"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FlowShell } from "@/components/thoranam/FlowShell";
import { createAlbum, getAlbum, getEventTypes, updateAlbum } from "@/lib/api";
import { hrefFor } from "@/lib/flow";

type EventRow = { id: number; name: string; slug?: string; description?: string | null };

function bucket(name: string): string {
  if (/wedding|reception|engagement|muhurtham|nichaya|nikah/i.test(name)) return "Wedding & rituals";
  if (/baby|maternity|birthday|naming|annapras|valaik|seemanth|house|upanayan|retirement|anniversary/i.test(name)) return "Family";
  if (/corporate|school|college|convocation/i.test(name)) return "Work";
  return "Other";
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
        } else if (list[0]) setPicked(list[0].id);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not load events");
      } finally {
        setLoading(false);
      }
    })();
  }, [editId]);

  const chips = ["All", ...Array.from(new Set(events.map((e) => bucket(e.name))))];
  const shown = useMemo(() => {
    return events.filter((e) => {
      const hit = !q || `${e.name} ${e.description || ""}`.toLowerCase().includes(q.toLowerCase());
      const group = filter === "All" || bucket(e.name) === filter;
      return hit && group;
    });
  }, [events, q, filter]);

  async function next() {
    if (!picked) throw new Error("Choose an event");
    const name = events.find((e) => e.id === picked)?.name || "Event";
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
      lede="Every event type your studio has published. The event sets the catalog, the face roles and the slot briefs."
      onNext={next}
      nextDisabled={!picked || loading}
      meta={events.find((e) => e.id === picked)?.name || "Choose an event"}
    >
      {error ? <p className="note">{error}</p> : null}
      <div className="toolbar">
        <label className="input">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={`Search ${events.length} events`}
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
      {loading ? <p className="muted">Loading events…</p> : shown.length === 0 ? (
        <div className="note">No events match. The list comes from the studio catalog, not a fixed set of names.</div>
      ) : (
        <div className="events">
          {shown.map((e) => (
            <button
              key={e.id}
              type="button"
              className={`card ev tilt rv ${picked === e.id ? "sel" : ""}`}
              onClick={() => setPicked(e.id)}
            >
              <div className="art" style={{ ["--bg" as string]: "radial-gradient(circle at 80% 10%, rgba(246,185,59,.28), transparent 55%), #2a211c" }} />
              {picked === e.id ? <div className="check">✓</div> : null}
              <div className="sheen" />
              <div className="body">
                <h3>{e.name}</h3>
                <p>{e.description || bucket(e.name)}</p>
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
    <Suspense fallback={<div className="page">Loading…</div>}>
      <EventsInner />
    </Suspense>
  );
}

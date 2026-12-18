"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FlowShell } from "@/components/thoranam/FlowShell";
import { createAlbum, getAlbum, getEventTypes, updateAlbum } from "@/lib/api";
import { hrefFor, loadAlbumCategories, saveAlbumCategories } from "@/lib/flow";
import { EVENT_OPTIONS, categoryLabel } from "@/lib/eventCategories";

type EventRow = { id: number; name: string; slug?: string };

function norm(value: string) {
  return value.trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function EventsInner() {
  const router = useRouter();
  const params = useSearchParams();
  const editId = params.get("albumId");
  const [rows, setRows] = useState<EventRow[]>([]);
  const initialEvent = (params.get("event") || "wedding").trim().toLowerCase();
  const [slug, setSlug] = useState(initialEvent || "wedding");
  const [categories, setCategories] = useState<string[]>([]);
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const list = (await getEventTypes()) as EventRow[];
        setRows(list);
        if (editId) {
          const album = await getAlbum(Number(editId));
          const hit = list.find((e) => e.id === album.event_type_id);
          if (hit) setSlug(norm(hit.slug || hit.name));
          setTitle(album.title || "");
          setCategories(loadAlbumCategories(editId));
        }
      } catch (e) {
        setError(e instanceof Error && !/fetch|network/i.test(e.message) ? e.message : "Could not reach the server.");
      } finally {
        setLoading(false);
      }
    })();
  }, [editId]);

  const options = useMemo(
    () => EVENT_OPTIONS.filter((o) => rows.some((r) => norm(r.slug || r.name) === o.slug)),
    [rows]
  );
  const current = options.find((o) => o.slug === slug) || options[0];

  function pickEvent(next: string) {
    setSlug(next);
    setCategories([]);
  }

  function toggle(cat: string) {
    setCategories((list) => (list.includes(cat) ? list.filter((c) => c !== cat) : [...list, cat]));
  }

  async function next() {
    const row = rows.find((r) => norm(r.slug || r.name) === current?.slug);
    if (!row || !current) throw new Error("Choose an event");
    const albumTitle = title.trim() || `${current.title} album`;
    let id = editId;
    if (id) {
      await updateAlbum(Number(id), { title: albumTitle, event_type_id: row.id });
    } else {
      const created = await createAlbum({ title: albumTitle, event_type_id: row.id, orientation: "LANDSCAPE", bit_depth: 16, sheet_count: 1 });
      id = String(created.id);
    }
    saveAlbumCategories(id, categories);
    router.push(hrefFor("faces", id));
  }

  return (
    <FlowShell
      step="events"
      albumId={editId}
      headline="Event & categories"
      lede="Choose the event and the parts of it this album covers."
      onNext={next}
      nextDisabled={!current || loading}
      meta={current ? [current.title, ...categories.map(categoryLabel)].join(" · ") : ""}
    >
      {error ? <div className="c-note err" style={{ marginBottom: 16 }}>{error}</div> : null}
      <div className="c-grid" style={{ gap: 28 }}>
        <section>
          <h2 className="c-section-title">Event</h2>
          <div className="c-grid four" data-testid="event-grid">
            {options.map((o) => (
              <button key={o.slug} type="button" className={"c-tile" + (o.slug === current?.slug ? " on" : "")} onClick={() => pickEvent(o.slug)}>
                <b>{o.title}</b>
                <small>{o.categories.slice(0, 3).map(categoryLabel).join(" · ")}</small>
              </button>
            ))}
          </div>
        </section>
        {current ? (
          <section>
            <h2 className="c-section-title">Categories</h2>
            <div className="c-chips" data-testid="category-chips">
              {current.categories.map((cat) => (
                <button key={cat} type="button" className={"c-chip" + (categories.includes(cat) ? " on" : "")} onClick={() => toggle(cat)}>
                  {categoryLabel(cat)}
                </button>
              ))}
            </div>
          </section>
        ) : null}
        <section style={{ maxWidth: 420 }}>
          <label className="c-field">
            <span>Album name</span>
            <input className="c-input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={current ? `${current.title} album` : "Album name"} />
          </label>
        </section>
      </div>
    </FlowShell>
  );
}

export default function EventsPage() {
  return (
    <Suspense fallback={null}>
      <EventsInner />
    </Suspense>
  );
}

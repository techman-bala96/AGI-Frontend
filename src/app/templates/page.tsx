"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FlowShell } from "@/components/thoranam/FlowShell";
import { AuthThumb } from "@/components/thoranam/FileReport";
import { getAlbum, getEventTypes, listReadyTemplateSets, selectTemplate, updateAlbum, type TemplateSet } from "@/lib/api";
import { hrefFor, loadAlbumCategories } from "@/lib/flow";
import { categoryLabel, eventOption } from "@/lib/eventCategories";

function norm(v: string) {
  return v.trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function TemplatesInner() {
  const router = useRouter();
  const params = useSearchParams();
  const albumId = params.get("albumId");
  const [event, setEvent] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [sets, setSets] = useState<TemplateSet[] | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!albumId) return;
    (async () => {
      try {
        const [album, events] = await Promise.all([getAlbum(Number(albumId)), getEventTypes()]);
        const row = events.find((e) => e.id === album.event_type_id);
        const slug = row ? norm(row.slug || row.name) : "wedding";
        const cats = loadAlbumCategories(albumId);
        setEvent(slug);
        setCategories(cats);
        const list = await listReadyTemplateSets(slug, cats);
        setSets(list);
        setPicked(album.template_set_id && list.some((s) => s.id === album.template_set_id) ? album.template_set_id : list[0]?.id ?? null);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not load template sets");
        setSets([]);
      }
    })();
  }, [albumId]);

  async function next() {
    if (!albumId || !picked) return;
    const set = sets?.find((s) => s.id === picked);
    if (set) await updateAlbum(Number(albumId), { album_size: set.size, orientation: set.orientation.toUpperCase() });
    await selectTemplate(Number(albumId), `set:${picked}`);
    router.push(hrefFor("slots", albumId));
  }

  const eventTitle = eventOption(event)?.title || event;

  return (
    <FlowShell
      step="templates"
      albumId={albumId}
      headline="Choose a template set"
      lede="Ready sets for this event. Sets matching your categories are listed first."
      onNext={next}
      nextDisabled={!picked}
      meta={[eventTitle, ...categories.map(categoryLabel)].filter(Boolean).join(" · ")}
    >
      {error ? <div className="c-note err" style={{ marginBottom: 16 }}>{error}</div> : null}
      {sets === null ? <p className="c-muted">Loading…</p> : null}
      {sets && sets.length === 0 ? <div className="c-note">No ready template sets for this event yet.</div> : null}
      <div className="c-grid" data-testid="set-picker">
        {(sets || []).map((set) => {
          const files = set.files.filter((f) => f.status === "accepted");
          const slots = files.reduce((n, f) => n + f.slot_count, 0);
          const match = (set.categories || []).filter((c) => categories.includes(c));
          return (
            <button key={set.id} type="button" className={"c-tile c-set" + (set.id === picked ? " on" : "")} onClick={() => setPicked(set.id)}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 12 }}>
                <b style={{ flex: 1 }}>{set.name}</b>
                {set.visibility === "private" ? <span className="c-tag">My template</span> : null}
                <small>{files.length} sheets · {slots} slots · {set.size.replace("x", " × ")} in</small>
              </div>
              <div className="strip">
                {files.map((f) => (
                  <div className="c-thumb" key={f.id}>
                    <AuthThumb url={f.thumbnail_url} alt="" className="cover" />
                  </div>
                ))}
              </div>
              <div className="c-chips">
                {(set.categories || []).map((c) => (
                  <span key={c} className={"c-tag" + (match.includes(c) ? " ok" : "")}>{categoryLabel(c)}</span>
                ))}
              </div>
            </button>
          );
        })}
      </div>
    </FlowShell>
  );
}

export default function TemplatesPage() {
  return (
    <Suspense fallback={null}>
      <TemplatesInner />
    </Suspense>
  );
}

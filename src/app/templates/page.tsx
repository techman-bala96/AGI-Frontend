"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FlowShell } from "@/components/thoranam/FlowShell";
import {
  getAlbum,
  getAvailableTemplates,
  getEventTypes,
  listPublishedTemplateSets,
  selectTemplate,
  updateAlbum,
  type AvailableTemplate,
  type StyleFamilyFilter,
  type TemplateSet,
} from "@/lib/api";
import { hrefFor } from "@/lib/flow";
import { lookForApi, lookTitle, sizeLabel, TEMPLATE_SIZES } from "@/lib/templateCatalog";
import { slotDisplayLabel } from "@/lib/slotRequirements";

function normSize(s?: string | null) {
  return (s || "").toLowerCase().replace(/×/g, "x").replace(/\s+/g, "");
}

async function publishedSizes(slug: string, family: string, ori: string) {
  const found: string[] = [];
  for (const candidate of TEMPLATE_SIZES) {
    try {
      const list = await listPublishedTemplateSets({
        event: slug,
        look: lookForApi(family),
        orientation: ori.toLowerCase(),
        size: candidate,
      });
      if (list.length) found.push(candidate);
    } catch {
      /* This size has no published set. */
    }
  }
  return found;
}

function newestFirst(list: TemplateSet[]) {
  return [...list].sort((a, b) => {
    const ap = a.published_at || "";
    const bp = b.published_at || "";
    if (ap !== bp) return ap < bp ? 1 : -1;
    return b.id - a.id;
  });
}

function GambitsInner() {
  const router = useRouter();
  const params = useSearchParams();
  const albumId = params.get("albumId");
  const [orientation, setOrientation] = useState<"LANDSCAPE" | "PORTRAIT">("LANDSCAPE");
  const [size, setSize] = useState<string>("");
  const [look, setLook] = useState<StyleFamilyFilter>("both");
  const [catalog, setCatalog] = useState<AvailableTemplate[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const [eventSlug, setEventSlug] = useState("");
  const [sets, setSets] = useState<TemplateSet[]>([]);
  const [setPick, setSetPick] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function loadSets(slug: string, family: string, ori: string, sheet: string) {
    if (!slug || !sheet) {
      setSets([]);
      setSetPick(null);
      return;
    }
    try {
      const list = newestFirst(await listPublishedTemplateSets({
        event: slug,
        look: lookForApi(family),
        orientation: ori.toLowerCase(),
        size: normSize(sheet),
      }));
      setSets(list);
      setSetPick(list[0]?.id ?? null);
    } catch (e) {
      setSets([]);
      setSetPick(null);
      setError(e instanceof Error ? e.message : "Could not load published template sets");
    }
  }

  async function load(ori: "LANDSCAPE" | "PORTRAIT", family: StyleFamilyFilter, preferredSize?: string) {
    if (!albumId) return "";
    setLoading(true);
    setError("");
    let nextSize = normSize(preferredSize);
    try {
      const list = await getAvailableTemplates(Number(albumId), {
        orientation: ori,
        style_family: family,
        resolution_dpi: 300,
        bit_depth: 16,
        color_mode: "RGB",
      });
      setCatalog(list);
      const sizes = Array.from(new Set(list.map((t) => normSize(t.sheet_size)).filter(Boolean)));
      nextSize = nextSize && (sizes.includes(nextSize) || sizes.length === 0) ? nextSize : sizes[0] || nextSize;
      setSize(nextSize);
      setPicked((id) => (id && list.some((t) => t.id === id) ? id : null));
    } catch {
      setCatalog([]);
      setSize(nextSize);
      setError("The built-in catalog is not reachable. Sizes come from the published template sets.");
    } finally {
      setLoading(false);
    }
    return nextSize;
  }

  useEffect(() => {
    if (!albumId) {
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const [album, events] = await Promise.all([getAlbum(Number(albumId)), getEventTypes()]);
        const ori = String(album.orientation || "LANDSCAPE").toUpperCase() === "PORTRAIT" ? "PORTRAIT" : "LANDSCAPE";
        const family = (album.style_family || "both") as StyleFamilyFilter;
        const slug = events.find((event) => event.id === album.event_type_id)?.slug || "";
        setOrientation(ori);
        setLook(family);
        setEventSlug(slug);
        let sheet = await load(ori, family, normSize(album.album_size));
        if (!sheet && slug) {
          const extra = await publishedSizes(slug, family, ori);
          if (extra.length) {
            sheet = extra[0];
            setSize(sheet);
            setError("");
          }
        }
        await loadSets(slug, family, ori, sheet);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not load the album");
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [albumId]);

  const sizes = useMemo(
    () => Array.from(new Set(catalog.map((t) => normSize(t.sheet_size)).filter(Boolean))),
    [catalog]
  );
  const cards = catalog.filter((t) => !size || normSize(t.sheet_size) === size);
  const selected = cards.find((t) => t.id === picked) || null;

  async function chooseOrientation(next: "LANDSCAPE" | "PORTRAIT") {
    setOrientation(next);
    if (albumId) await updateAlbum(Number(albumId), { orientation: next });
    let sheet = await load(next, look, size);
    if (!sheet && eventSlug) {
      const extra = await publishedSizes(eventSlug, look, next);
      if (extra.length) {
        sheet = extra[0];
        setSize(sheet);
        setError("");
      }
    }
    await loadSets(eventSlug, look, next, sheet);
  }

  async function chooseSize(nextSize: string) {
    setSize(nextSize);
    await loadSets(eventSlug, look, orientation, nextSize);
  }

  async function next() {
    if (!albumId) throw new Error("Start an event first");
    if (size) await updateAlbum(Number(albumId), { album_size: size, orientation });
    if (sets.length) {
      if (!setPick) throw new Error("Select a published template set");
      await selectTemplate(Number(albumId), `set:${setPick}`);
    } else {
      if (!selected) throw new Error("Select a template from the catalog");
      await selectTemplate(Number(albumId), selected.id);
    }
    router.push(hrefFor("faces", albumId));
  }

  return (
    <FlowShell
      step="gambits"
      albumId={albumId}
      kicker="Step 04 · Gambits"
      headline="Real PSD *spreads*, filtered your way."
      lede="Orientation first, then page size. Print specs stay locked at 300 dpi and 16-bit RGB. Every card is a catalog template, with the people and counts read from its slots."
      onNext={next}
      nextDisabled={sets.length ? !setPick : !selected}
      meta={sets.length ? `${sets.length} published sets` : selected ? `${selected.style_type || "Template"} · ${cards.length} in this size` : `${cards.length} templates`}
    >
      <div className="filters">
        <div className="fstep rv">
          <div className="fl"><b>1</b>Orientation</div>
          <div className="seg">
            <button type="button" className={orientation === "PORTRAIT" ? "on" : ""} onClick={() => void chooseOrientation("PORTRAIT")}>
              <i className="ori" />Portrait
            </button>
            <button type="button" className={orientation === "LANDSCAPE" ? "on" : ""} onClick={() => void chooseOrientation("LANDSCAPE")}>
              <i className="ori l" />Landscape
            </button>
          </div>
        </div>
        <div className="fstep rv">
          <div className="fl"><b>2</b>Page size</div>
          <div className="seg">
            {(sizes.length ? sizes : size ? [size] : []).length === 0 ? <button type="button" disabled>No sizes</button> : (sizes.length ? sizes : [size]).map((s) => (
              <button key={s} type="button" className={size === s ? "on" : ""} onClick={() => void chooseSize(s)}>{s.replace("x", "×")}</button>
            ))}
          </div>
        </div>
        <div className="fstep rv"><div className="fl"><b>3</b>Resolution</div><div className="lockv">300 dpi</div></div>
        <div className="fstep rv"><div className="fl"><b>4</b>Colour depth</div><div className="lockv">16-bit RGB</div></div>
      </div>
      <div className="sec-h">
        <h2 className="h2">{size ? size.replace("x", "×") : "Catalog"} <span className="muted" style={{ fontSize: ".6em" }}>{sets.length ? `${sets.length} published` : `${cards.length} templates`}</span></h2>
        <span className="chip warm">Look: {look === "both" ? "Traditional + Candid" : look}</span>
      </div>
      {sets.length ? (
        <section data-testid="set-picker" style={{ marginBottom: 18 }}>
          <div className="note" style={{ marginBottom: 12 }}>
            Published sets for this category. The newest is selected. This is a choice, not an upload. Leave it and auto-fill still uses that newest set.
          </div>
          <div className="sheets">
            {sets.map((set) => {
              const newest = sets[0]?.id === set.id;
              const slots = set.files.reduce((sum, file) => sum + (file.status === "accepted" ? file.slot_count : 0), 0);
              return (
                <button key={set.id} type="button" className={`card sheet tilt ${setPick === set.id ? "sel" : ""}`} data-testid="published-set" onClick={() => setSetPick(set.id)}>
                  <div className="body">
                    <h3>
                      <span>{set.name}</span>
                      {newest ? <span className="chip warm">Newest</span> : <span className="chip">Published</span>}
                    </h3>
                    <div className="specs">
                      <span>{lookTitle(set.look)}</span>
                      <span>{sizeLabel(set.size)}</span>
                      <span>{set.orientation}</span>
                      <span>v{set.version}</span>
                      <span>{set.files.filter((file) => file.status === "accepted").length} sheets</span>
                      <span>{slots} photo holes</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      ) : (
        <div className="note" data-testid="fallback-note" style={{ marginBottom: 16 }}>
          No published template set for this event, look, orientation and size. Auto-fill uses the built-in library (atu).
        </div>
      )}
      {error ? <div className="note" style={{ marginBottom: 16 }}>{error}</div> : null}
      {sets.length ? null : loading ? <p className="muted">Loading the catalog…</p> : cards.length === 0 ? (
        <div className="note">No templates in the catalog for this event, look, orientation and size. Sizes appear only when the catalog has them.</div>
      ) : (
        <div className="sheets">
          {cards.map((t) => {
            const roles = Array.from(new Set((t.slots || []).flatMap((s) => s.must_include_roles || []))).slice(0, 4);
            return (
              <button key={t.id} type="button" className={`card sheet tilt ${picked === t.id ? "sel" : ""}`} onClick={() => setPicked(t.id)}>
                <div className="sheen" />
                <div className="spread">
                  {t.preview_image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={t.preview_image_url} alt="" />
                  ) : <div style={{ background: "#ddd", height: "100%" }} />}
                </div>
                <div className="body">
                  <h3>
                    <span>{t.style_type || t.id}</span>
                    <span className="chip ok" style={{ height: 24 }}>{t.sheet_count || t.slots?.length || "—"} from catalog</span>
                  </h3>
                  <div className="specs">
                    {t.sheet_size ? <span>{t.sheet_size}</span> : null}
                    <span>{t.orientation}</span>
                    <span>{(t.slots || []).length} photo holes</span>
                    {t.sheet_count ? <span>{t.sheet_count} sheets</span> : null}
                    <span>300 dpi</span>
                    <span>16-bit RGB</span>
                  </div>
                  {roles.length ? <p className="muted" style={{ margin: "8px 0 0", fontSize: 12.5 }}>Slots ask for {roles.join(", ")}</p> : null}
                </div>
              </button>
            );
          })}
        </div>
      )}
      {selected && (selected.slots || []).length > 0 ? (
        <div className="card pad" style={{ marginTop: 18 }}>
          <h2 className="h2" style={{ fontSize: 26 }}>Slot content · {selected.style_type}</h2>
          <div className="chips" style={{ marginTop: 10 }}>
            {(selected.slots || []).map((s) => (
              <span key={`${s.sheet_index}-${s.slot_id}`} className="chip">
                {slotDisplayLabel(s.slot_id, s.instruction_text)}
                {s.must_include_roles?.length ? ` · ${s.must_include_roles.join(", ")}` : ""}
                {s.min_faces != null ? ` · ${s.min_faces}${s.max_faces != null && s.max_faces !== s.min_faces ? `–${s.max_faces}` : ""} faces` : ""}
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </FlowShell>
  );
}

export default function TemplatesPage() {
  return <Suspense fallback={<div className="page">Loading…</div>}><GambitsInner /></Suspense>;
}

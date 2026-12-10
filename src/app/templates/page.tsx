"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FlowShell } from "@/components/thoranam/FlowShell";
import {
  getAlbum,
  getAvailableTemplates,
  getEventTypes,
  listIdentities,
  listPublishedTemplateSets,
  me,
  selectTemplate,
  updateAlbum,
  type AvailableTemplate,
  type StyleFamilyFilter,
  type TemplateSet,
} from "@/lib/api";
import { hrefFor } from "@/lib/flow";
import { lookForApi, lookTitle, sizeLabel, TEMPLATE_SIZES } from "@/lib/templateCatalog";
import { AuthThumb } from "@/components/thoranam/FileReport";
import { BlankSpread, type RegistryPerson } from "@/components/thoranam/BlankSpread";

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
  const [view, setView] = useState<"library" | "sets">("sets");
  const [samplePreview, setSamplePreview] = useState(true);
  const [people, setPeople] = useState<RegistryPerson[]>([]);
  const [role, setRole] = useState("");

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
      setError("The studio sets could not be loaded. The built-in catalog still works.");
    }
  }

  async function load(ori: "LANDSCAPE" | "PORTRAIT", family: StyleFamilyFilter, preferredSize?: string) {
    if (!albumId) return "";
    setLoading(true);
    setError("");
    let nextSize = normSize(preferredSize);
    try {
      const query = { orientation: ori, style_family: family, resolution_dpi: 300, bit_depth: 16, color_mode: "RGB" } as const;
      // The catalog service can be busy drawing previews; one quiet retry before showing an error.
      const list = await getAvailableTemplates(Number(albumId), query).catch(async () => {
        await new Promise((resolve) => setTimeout(resolve, 2500));
        return getAvailableTemplates(Number(albumId), query);
      });
      setCatalog(list);
      const sizes = Array.from(new Set(list.map((t) => normSize(t.sheet_size)).filter(Boolean)));
      nextSize = nextSize && (sizes.includes(nextSize) || sizes.length === 0) ? nextSize : sizes[0] || nextSize;
      setSize(nextSize);
      setPicked((id) => (id && list.some((t) => t.id === id) ? id : null));
    } catch {
      setCatalog([]);
      setSize(nextSize);
      setError("The built-in catalog could not be reached. Try again in a moment.");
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
        setError("This album could not be opened. Reload to try again.");
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [albumId]);

  useEffect(() => {
    if (!albumId) return;
    void listIdentities(Number(albumId)).then(setPeople).catch(() => setPeople([]));
  }, [albumId]);

  useEffect(() => {
    void me().then((u) => setRole(u.role || "")).catch(() => setRole(""));
  }, []);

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
    if (sets.length && view === "sets") {
      if (!setPick) throw new Error("Select a published template set");
      await selectTemplate(Number(albumId), `set:${setPick}`);
    } else {
      if (!selected) throw new Error("Select a template from the catalog");
      await selectTemplate(Number(albumId), selected.id);
    }
    router.push(hrefFor("faces", albumId));
  }

  const source = sets.length && view === "sets" ? "sets" : "library";
  const pickedSet = sets.find((set) => set.id === setPick) || null;

  return (
    <FlowShell
      step="gambits"
      albumId={albumId}
      kicker="Step 04 · Gambits"
      headline="Blank spreads, ready for *your* photographs."
      lede="Each template is a real album page design. Point at a photo area to see it, click or tap it for its size and brief. Your photographs go in later, after you upload them."
      onNext={next}
      nextDisabled={source === "sets" ? !setPick : !selected}
      meta={source === "sets" ? (pickedSet ? pickedSet.name : "Choose a set") : selected ? templateName(selected, cards.indexOf(selected)) : `${cards.length} spreads`}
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
            {(sizes.length ? sizes : size ? [size] : []).length === 0 ? <span className="lockv">None for this look</span> : (sizes.length ? sizes : [size]).map((s) => (
              <button key={s} type="button" className={size === s ? "on" : ""} onClick={() => void chooseSize(s)}>{s.replace("x", "×")}</button>
            ))}
          </div>
        </div>
        <div className="fstep rv"><div className="fl"><b>3</b>Resolution</div><div className="lockv">300 dpi</div></div>
        <div className="fstep rv"><div className="fl"><b>4</b>Colour depth</div><div className="lockv">16-bit RGB</div></div>
      </div>

      <div className="gb-head">
        <div className="gb-source" role="tablist" aria-label="Template source">
          <button type="button" role="tab" aria-selected={source === "library"} className={source === "library" ? "on" : ""} onClick={() => setView("library")}>
            Built-in catalog <em>{cards.length}</em>
          </button>
          <button type="button" role="tab" aria-selected={source === "sets"} className={source === "sets" ? "on" : ""} disabled={!sets.length} onClick={() => setView("sets")} title={sets.length ? "" : "No studio set is published for this event, look and size yet"}>
            Studio sets <em>{sets.length}</em>
          </button>
        </div>
        <span className="pill tone-busy">{look === "both" ? "Traditional + Candid" : look === "candid" ? "Candid" : "Traditional"}</span>
        {source === "library" ? (
          <label className="gb-demo">
            <input type="checkbox" checked={samplePreview} onChange={(e) => setSamplePreview(e.target.checked)} />
            <span>Preview with sample photos</span>
            <small>Samples only, never printed</small>
          </label>
        ) : null}
      </div>
      <p className="gb-note" data-testid="fallback-note">
        {source === "sets"
          ? "Studio sets are the PSDs your studio published for this category. The newest is selected, and auto-fill uses it."
          : `${cards.length} blank spreads for this event and look, in ${size ? size.replace("x", "×") : "this size"}. Shown with real wedding sample photos; turn them off to see the empty design. Samples are never printed.`}
      </p>
      {error ? <div className="note state-error" role="alert" style={{ marginBottom: 16 }}>{error}</div> : null}

      {source === "sets" ? (
        <section data-testid="set-picker" className="gb-grid">
          {sets.map((set) => {
            const newest = sets[0]?.id === set.id;
            const accepted = set.files.filter((file) => file.status === "accepted");
            const holes = accepted.reduce((sum, file) => sum + file.slot_count, 0);
            const thumb = accepted.find((file) => file.thumbnail_url)?.thumbnail_url;
            return (
              <button key={set.id} type="button" className={`gb-card ${setPick === set.id ? "sel" : ""}`} data-testid="published-set" onClick={() => setSetPick(set.id)}>
                <div className="gb-pic">
                  {thumb ? <AuthThumb url={thumb} alt="" className="gb-img" /> : <div className="gb-blank"><span>{accepted.length} spreads</span></div>}
                  <i className="gb-fold" />
                </div>
                <div className="gb-body">
                  <span className="rs-label">{newest ? "Newest · studio set" : "Studio set"} · v{set.version}</span>
                  <b>{set.name}</b>
                  <small>{lookTitle(set.look)} · {sizeLabel(set.size)} · {accepted.length} spreads · {holes} photo windows</small>
                </div>
              </button>
            );
          })}
        </section>
      ) : loading ? (
        <div className="gb-grid" aria-busy="true">
          {Array.from({ length: 6 }, (_, i) => <div key={i} className="gb-card skel"><div className="gb-pic" /><div className="gb-body"><i /><i /></div></div>)}
        </div>
      ) : cards.length === 0 ? (
        <div className="state empty-state">
          <b>No spreads for this combination</b>
          <span>The catalog has nothing for this event, look, orientation and size. Try the other orientation or the Traditional + Candid look.</span>
        </div>
      ) : (
        <div className="gb-grid">
          {cards.map((t, index) => (
            <button key={t.id} type="button" className={`gb-card ${picked === t.id ? "sel" : ""}`} onClick={() => setPicked(t.id)}>
              <div className="gb-pic">
                {samplePreview && t.preview_image_url && !t.design_image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="gb-img" src={t.preview_image_url} alt="Demo fill with sample photographs" loading={index < 3 ? "eager" : "lazy"} decoding="async" onLoad={(e) => { if (e.currentTarget.naturalWidth < 40) e.currentTarget.style.display = "none"; }} onError={(e) => { e.currentTarget.style.display = "none"; }} />
                ) : (t.slots && t.slots.length) || (t.texts && t.texts.length) ? (
                  <BlankSpread
                    slots={t.slots?.length ? t.slots : fallbackSlots()}
                    texts={t.texts}
                    width={t.canvas_width}
                    height={t.canvas_height}
                    orientation={t.orientation || orientation}
                    people={people}
                    templateId={t.id}
                    role={role}
                    label={templateName(t, index)}
                    designUrl={artUrl(t, samplePreview)}
                    sample={samplePreview && Boolean(t.sample_preview_url)}
                  />
                ) : (
                  <div className="gb-blank"><span>Blank layout</span></div>
                )}
                {samplePreview && !t.sample_preview_url ? <span className="gb-demo-tag">Demo fill</span> : null}
                {picked === t.id ? <span className="look2-sel">Selected</span> : null}
              </div>
              <div className="gb-body">
                <span className="rs-label">{templateLook(t)}</span>
                <b>{templateName(t, index)}</b>
                <small>{(t.sheet_size || size).replace("x", "×")} in · {String(t.orientation || orientation).toLowerCase()} · 300 dpi · 16-bit</small>
              </div>
            </button>
          ))}
        </div>
      )}
      {selected && source === "library" ? (
        <div className="card pad gb-detail" style={{ marginTop: 18 }}>
          <h2 className="h2" style={{ fontSize: 26 }}>{samplePreview ? "With sample photos" : "The template as designed"}</h2>
          <p className="gb-note" style={{ margin: "6px 0 14px" }}>
            {samplePreview
              ? "Real wedding sample photos, placed the way auto-fill places yours: every area filled edge to edge, faces and heads kept whole. The samples are not part of the template and are never printed."
              : selected.design_image_url
                ? "The template exactly as designed, with its photo areas empty. Auto-fill places your uploaded photographs in these areas later, in the review editor."
                : "Empty windows on the cream page. Auto-fill places your uploaded photographs here later, in the review editor."}
          </p>
          <div className="gb-detail-art">
            {samplePreview && selected.preview_image_url && !selected.design_image_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="gb-detail-img" src={selected.preview_image_url} alt="Demo fill with sample photographs" />
            ) : (
              <BlankSpread
                slots={selected.slots?.length ? selected.slots : fallbackSlots()}
                texts={selected.texts}
                width={selected.canvas_width}
                height={selected.canvas_height}
                orientation={selected.orientation || orientation}
                people={people}
                templateId={selected.id}
                role={role}
                designUrl={artUrl(selected, samplePreview)}
                sample={samplePreview && Boolean(selected.sample_preview_url)}
                detail
                label={templateName(selected, cards.indexOf(selected))}
              />
            )}
          </div>
          <p className="gb-note" style={{ marginTop: 14 }}>
            Point at a photo area to see its outline. Click or tap it for its size, shape{samplePreview ? ", the sample crop" : ""} and brief. Photo areas cannot be moved or resized.
          </p>
        </div>
      ) : null}
    </FlowShell>
  );
}

function fallbackSlots(): import("@/lib/api").CatalogSlot[] {
  return [
    { slot_id: "window-1", x_pct: 4, y_pct: 8, width_pct: 42, height_pct: 80, z_index: 0, shot_type: "photo", requirement: "optional", label: "Photo window" },
    { slot_id: "window-2", x_pct: 54, y_pct: 8, width_pct: 42, height_pct: 80, z_index: 1, shot_type: "photo", requirement: "optional", label: "Photo window" },
  ];
}

/** The PSD filled with sample photos when the toggle is on, else the empty design. */
function artUrl(t: AvailableTemplate, sample: boolean): string | null | undefined {
  return (sample && t.sample_preview_url) || t.design_image_url;
}

function templateName(t: AvailableTemplate, index: number) {
  if (t.title) return t.title;
  const tag = (t.style_tags || [])[0] || "";
  const name = tag.split("·").pop()?.trim();
  if (name) return name.replace(/spread \d+$/i, `spread ${String(index + 1).padStart(2, "0")}`).replace(/\b\w/, (c) => c.toUpperCase());
  if (t.style_type && !/^atu:|^[0-9a-f-]{20,}$/i.test(t.style_type)) return t.style_type;
  return `Catalog spread ${String(index + 1).padStart(2, "0")}`;
}

function templateLook(t: AvailableTemplate) {
  const tag = (t.style_tags || [])[0] || "";
  const look = tag.includes("·") ? tag.split("·")[0].trim() : "";
  return look || lookTitle(String(t.style_family || "traditional_candid"));
}

export default function TemplatesPage() {
  return <Suspense fallback={<div className="page" />}><GambitsInner /></Suspense>;
}

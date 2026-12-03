"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FlowShell } from "@/components/thoranam/FlowShell";
import {
  getAlbum,
  getAvailableTemplates,
  selectTemplate,
  updateAlbum,
  type AvailableTemplate,
  type StyleFamilyFilter,
} from "@/lib/api";
import { hrefFor } from "@/lib/flow";
import { slotDisplayLabel } from "@/lib/slotRequirements";

function normSize(s?: string | null) {
  return (s || "").toLowerCase().replace(/×/g, "x").replace(/\s+/g, "");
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
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function load(ori: "LANDSCAPE" | "PORTRAIT", family: StyleFamilyFilter) {
    if (!albumId) return;
    setLoading(true);
    setError("");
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
      setSize((current) => (current && sizes.includes(current) ? current : sizes[0] || ""));
      setPicked((id) => (id && list.some((t) => t.id === id) ? id : null));
    } catch (e) {
      setCatalog([]);
      setError(e instanceof Error ? e.message : "Catalog unavailable");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!albumId) {
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const album = await getAlbum(Number(albumId));
        const ori = String(album.orientation || "LANDSCAPE").toUpperCase() === "PORTRAIT" ? "PORTRAIT" : "LANDSCAPE";
        const family = (album.style_family || "both") as StyleFamilyFilter;
        setOrientation(ori);
        setLook(family);
        await load(ori, family);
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
    await load(next, look);
  }

  async function next() {
    if (!albumId || !selected) throw new Error("Select a template from the catalog");
    if (size) await updateAlbum(Number(albumId), { album_size: size, orientation });
    await selectTemplate(Number(albumId), selected.id);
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
      nextDisabled={!selected}
      meta={selected ? `${selected.style_type || "Template"} · ${cards.length} in this size` : `${cards.length} templates`}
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
            {sizes.length === 0 ? <button type="button" disabled>No sizes</button> : sizes.map((s) => (
              <button key={s} type="button" className={size === s ? "on" : ""} onClick={() => setSize(s)}>{s.replace("x", "×")}</button>
            ))}
          </div>
        </div>
        <div className="fstep rv"><div className="fl"><b>3</b>Resolution</div><div className="lockv">300 dpi</div></div>
        <div className="fstep rv"><div className="fl"><b>4</b>Colour depth</div><div className="lockv">16-bit RGB</div></div>
      </div>
      <div className="sec-h">
        <h2 className="h2">{size ? size.replace("x", "×") : "Catalog"} <span className="muted" style={{ fontSize: ".6em" }}>{cards.length} templates</span></h2>
        <span className="chip warm">Look: {look === "both" ? "Traditional + Candid" : look}</span>
      </div>
      {error ? <div className="note" style={{ marginBottom: 16 }}>{error}</div> : null}
      {loading ? <p className="muted">Loading the catalog…</p> : cards.length === 0 ? (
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

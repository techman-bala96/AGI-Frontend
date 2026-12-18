"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AdminShell } from "@/components/thoranam/AdminShell";
import { FileReportList } from "@/components/thoranam/FileReport";
import { createTemplateSet, type TemplateSet } from "@/lib/api";
import { EVENT_OPTIONS, categoryLabel } from "@/lib/eventCategories";
import { TEMPLATE_SIZES } from "@/lib/templateCatalog";

export default function NewTemplateSetPage() {
  const router = useRouter();
  const [stage, setStage] = useState<0 | 1>(0);
  const [event, setEvent] = useState("wedding");
  const [categories, setCategories] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [orientation, setOrientation] = useState("landscape");
  const [size, setSize] = useState("15x28");

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const ev = (sp.get("event") || "").trim().toLowerCase();
    const sz = (sp.get("size") || "").trim().toLowerCase();
    if (ev && EVENT_OPTIONS.some((o) => o.slug === ev)) setEvent(ev);
    if (sz) setSize(sz);
  }, []);
  const [files, setFiles] = useState<File[]>([]);
  const [result, setResult] = useState<TemplateSet | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const option = EVENT_OPTIONS.find((e) => e.slug === event) || EVENT_OPTIONS[0];

  function toggle(cat: string) {
    setCategories((list) => (list.includes(cat) ? list.filter((c) => c !== cat) : [...list, cat]));
  }

  async function upload() {
    setBusy(true);
    setError("");
    try {
      const psds = files.filter((f) => /\.psd$/i.test(f.name));
      const zip = files.find((f) => /\.zip$/i.test(f.name)) || null;
      const created = await createTemplateSet({
        name: name.trim() || `${option.title} templates`,
        event,
        look: "traditional",
        orientation,
        size,
        files: psds,
        archive: zip,
        categories,
      });
      setResult(created);
      if ((created.files || []).every((f) => f.status === "accepted") && created.files.length) {
        router.push(`/admin/template-sets/${created.id}/rules`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminShell
      title={stage === 0 ? "Event & categories" : "Upload plain PSD templates"}
      lede={stage === 0 ? "File the new template set under an event and its categories." : "Slots are detected from the PSD, split into pieces and read for placing, rule and edit."}
      step={stage}
    >
      {error ? <div className="c-note err" style={{ marginBottom: 16 }}>{error}</div> : null}
      {stage === 0 ? (
        <div className="c-grid" style={{ gap: 26 }}>
          <section>
            <h2 className="c-section-title">Event</h2>
            <div className="c-grid four">
              {EVENT_OPTIONS.map((o) => (
                <button key={o.slug} type="button" className={"c-tile" + (o.slug === event ? " on" : "")} onClick={() => { setEvent(o.slug); setCategories([]); }}>
                  <b>{o.title}</b>
                  <small>{o.categories.length} categories</small>
                </button>
              ))}
            </div>
          </section>
          <section>
            <h2 className="c-section-title">Categories</h2>
            <div className="c-chips">
              {option.categories.map((c) => (
                <button key={c} type="button" className={"c-chip" + (categories.includes(c) ? " on" : "")} onClick={() => toggle(c)}>{categoryLabel(c)}</button>
              ))}
            </div>
          </section>
          <div className="c-actions">
            <button className="c-btn solid" type="button" onClick={() => setStage(1)}>Continue to upload</button>
          </div>
        </div>
      ) : (
        <div className="c-grid" style={{ gap: 20, maxWidth: 880 }}>
          <div className="c-card">
            <div className="c-grid three" style={{ gap: 14 }}>
              <label className="c-field" style={{ gridColumn: "span 3" }}>
                <span>Set name</span>
                <input className="c-input" value={name} onChange={(e) => setName(e.target.value)} placeholder={`${option.title} templates`} />
              </label>
              <label className="c-field">
                <span>Orientation</span>
                <select className="c-select" value={orientation} onChange={(e) => setOrientation(e.target.value)}>
                  <option value="landscape">Landscape</option>
                  <option value="portrait">Portrait</option>
                </select>
              </label>
              <label className="c-field">
                <span>Sheet size (in)</span>
                <select className="c-select" value={size} onChange={(e) => setSize(e.target.value)}>
                  {TEMPLATE_SIZES.map((s) => <option key={s} value={s}>{s.replace("x", " × ")}</option>)}
                </select>
              </label>
              <div className="c-field">
                <span>Filed under</span>
                <div style={{ paddingTop: 8 }}>{[option.title, ...categories.map(categoryLabel)].join(" · ")}</div>
              </div>
            </div>
          </div>
          <label className="c-drop">
            <b>{files.length ? `${files.length} file${files.length > 1 ? "s" : ""} selected` : "Choose PSD files or one zip"}</b>
            <span>{files.length ? files.map((f) => f.name).join(", ") : "Plain templates at 300 dpi"}</span>
            <input type="file" multiple accept=".psd,.zip" hidden onChange={(e) => setFiles(Array.from(e.target.files || []))} />
          </label>
          <div className="c-actions">
            <button className="c-btn ghost" type="button" onClick={() => setStage(0)}>Back</button>
            <button className="c-btn solid" type="button" disabled={busy || files.length === 0} onClick={() => void upload()}>{busy ? "Checking…" : "Upload and detect slots"}</button>
          </div>
          {result ? (
            <div className="c-grid" style={{ gap: 12 }}>
              <div className="c-actions">
                <span className="c-muted">{result.files.filter((f) => f.status === "accepted").length} accepted · {result.files.filter((f) => f.status !== "accepted").length} need a fix</span>
                <a className="c-btn sm" href={`/admin/template-sets/${result.id}/rules`}>Verify slot info</a>
              </div>
              <FileReportList files={result.files} />
            </div>
          ) : null}
        </div>
      )}
    </AdminShell>
  );
}

"use client";

import { useState } from "react";
import { AdminShell } from "@/components/thoranam/AdminShell";
import { FileReportList } from "@/components/thoranam/FileReport";
import { ApiError, createTemplateSet, type TemplateSet } from "@/lib/api";
import { TEMPLATE_EVENTS, TEMPLATE_LOOKS, TEMPLATE_ORIENTATIONS, TEMPLATE_SIZES, sizeLabel } from "@/lib/templateCatalog";

export default function NewTemplateSetPage() {
  const [name, setName] = useState("");
  const [event, setEvent] = useState("wedding");
  const [look, setLook] = useState("traditional");
  const [orientation, setOrientation] = useState("landscape");
  const [size, setSize] = useState("15x28");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<TemplateSet | null>(null);

  function take(list: FileList | File[] | null) {
    const next = Array.from(list || []);
    if (!next.length) return;
    setFiles(next);
    setResult(null);
    setError("");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const psds = files.filter((file) => file.name.toLowerCase().endsWith(".psd"));
    const zips = files.filter((file) => file.name.toLowerCase().endsWith(".zip"));
    if (!name.trim()) {
      setError("Name the set before uploading.");
      return;
    }
    if (!psds.length && !zips.length) {
      setError("Drop one or more PSD files, or a zip of PSDs.");
      return;
    }
    if (zips.length > 1) {
      setError("Send one zip. Extra archives were not uploaded.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const created = await createTemplateSet({
        name: name.trim(),
        event,
        look,
        orientation,
        size,
        files: psds,
        archive: zips[0] || null,
      });
      setResult(created);
    } catch (err) {
      setResult(null);
      setError(err instanceof ApiError ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  const rejected = result ? result.files.filter((file) => file.status !== "accepted") : [];

  return (
    <AdminShell
      kicker="Admin · Upload"
      title="New template set"
      lede="A PSD is accepted only when the canvas, 300 dpi, slots and masks all pass. A rejected file is listed with its problems and is not stored as a valid template."
    >
      <form className="card pad" onSubmit={submit} style={{ display: "grid", gap: 12, marginBottom: 18 }}>
        <label className="admin-field">
          Name
          <input aria-label="Set name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Mandap evening" />
        </label>
        <div className="admin-filters">
          <label className="admin-field">Event
            <select aria-label="Event" value={event} onChange={(e) => setEvent(e.target.value)}>
              {TEMPLATE_EVENTS.map((item) => <option key={item.slug} value={item.slug}>{item.title}</option>)}
            </select>
          </label>
          <label className="admin-field">Look
            <select aria-label="Look" value={look} onChange={(e) => setLook(e.target.value)}>
              {TEMPLATE_LOOKS.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select>
          </label>
          <label className="admin-field">Orientation
            <select aria-label="Orientation" value={orientation} onChange={(e) => setOrientation(e.target.value)}>
              {TEMPLATE_ORIENTATIONS.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select>
          </label>
          <label className="admin-field">Size
            <select aria-label="Size" value={size} onChange={(e) => setSize(e.target.value)}>
              {TEMPLATE_SIZES.map((item) => <option key={item} value={item}>{sizeLabel(item)}</option>)}
            </select>
          </label>
        </div>
        <label
          className="drop"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); take(e.dataTransfer.files); }}
        >
          <div style={{ fontWeight: 600 }}>Drop PSDs or one zip</div>
          <div className="muted">{files.length ? files.map((file) => file.name).join(", ") : "Nothing chosen yet"}</div>
          <input type="file" accept=".psd,.zip,application/zip,application/octet-stream" multiple hidden onChange={(e) => take(e.target.files)} />
        </label>
        {error ? <div className="note" data-testid="upload-error">{error}</div> : null}
        <button className="btn warm" type="submit" disabled={busy} data-testid="upload-submit">
          <span>{busy ? "Reading the PSDs…" : "Upload and check"}</span>
        </button>
      </form>
      {result ? (
        <section data-testid="upload-report">
          <div className="sec-h">
            <h2 className="h2">{result.name}</h2>
            <span className={`chip ${rejected.length ? "req" : "ok"}`}>
              {result.accepted ?? result.files.filter((file) => file.status === "accepted").length} accepted
              {" · "}
              {result.rejected ?? rejected.length} rejected
              {" · "}
              {result.status}
            </span>
          </div>
          {rejected.length ? (
            <div className="note" style={{ marginBottom: 14 }} data-testid="reject-note">
              {rejected.length} file{rejected.length === 1 ? "" : "s"} rejected. {rejected.map((file) => file.filename).join(", ")} {rejected.length === 1 ? "is" : "are"} not stored as a valid template. Publish stays off until every file is accepted.
            </div>
          ) : (
            <div className="note" style={{ marginBottom: 14 }}>Every file was accepted. The set is still a draft until you publish it.</div>
          )}
          <FileReportList files={result.files} />
          <a className="btn primary" href={`/admin/template-sets/${result.id}`} style={{ marginTop: 16 }}>Open the set</a>
        </section>
      ) : null}
    </AdminShell>
  );
}

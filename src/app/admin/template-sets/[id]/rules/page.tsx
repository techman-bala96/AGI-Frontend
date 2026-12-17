"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { AdminShell } from "@/components/thoranam/AdminShell";
import { AuthThumb } from "@/components/thoranam/FileReport";
import { SlotLayerInfoPanel } from "@/components/thoranam/SlotLayerInfoPanel";
import { SlotSheet } from "@/components/thoranam/SlotSheet";
import {
  downloadSlotRules,
  getSlotRules,
  importSlotRules,
  publishTemplateSet,
  type LayerInfoView,
  type SlotRulesDocument,
} from "@/lib/api";

export default function SlotRulesPage() {
  const params = useParams<{ id: string }>();
  const setId = Number(params.id);
  const [doc, setDoc] = useState<SlotRulesDocument | null>(null);
  const [fileId, setFileId] = useState<number | null>(null);
  const [slotName, setSlotName] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function applyDocument(next: SlotRulesDocument) {
    setDoc(next);
    const files = next.files.filter((file) => file.slots.length);
    const keep = files.find((f) => f.file_id === fileId) || files[0] || next.files[0];
    if (keep) setFileId(keep.file_id);
  }

  useEffect(() => {
    if (!Number.isFinite(setId)) return;
    getSlotRules(setId)
      .then(applyDocument)
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load the slots"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setId]);

  const file = doc?.files.find((item) => item.file_id === fileId) || null;
  const slot = file?.slots.find((item) => item.slot_name === slotName) || null;
  const total = doc ? doc.files.reduce((n, f) => n + f.slots.filter((s) => !s.visible?.hidden).length, 0) : 0;

  function layerInfoSaved(next: LayerInfoView) {
    setDoc((current) => current ? {
      ...current,
      files: current.files.map((item) => item.file_id !== fileId ? item : {
        ...item,
        slots: item.slots.map((s) => s.slot_name === slotName ? { ...s, layer_info: next } : s),
      }),
    } : current);
  }

  async function publish() {
    setBusy(true);
    setError("");
    try {
      await publishTemplateSet(setId);
      setDoc((d) => (d ? { ...d, status: "published" } : d));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not publish");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminShell title={doc?.name || "Verify slot info"} step={doc?.status === "published" ? 3 : 2} lede="Click a slot to check its placing, rule and edit.">
      <div className="c-actions" style={{ marginBottom: 18 }} data-testid="rule-export">
        <span className={"c-tag" + (doc?.status === "published" ? " ok" : "")}>{doc?.status === "published" ? "Ready" : "Draft"}</span>
        <span className="c-muted" style={{ fontSize: 13 }}>{doc ? `${doc.files.length} sheets · ${total} slots` : ""}</span>
        <span style={{ flex: 1 }} />
        <button className="c-btn sm ghost" type="button" data-testid="export-json" onClick={() => void downloadSlotRules(setId, "json")}>Export JSON</button>
        <button className="c-btn sm ghost" type="button" data-testid="export-csv" onClick={() => void downloadSlotRules(setId, "csv")}>Export CSV</button>
        <label className="c-btn sm ghost">
          Import
          <input
            type="file"
            accept=".json,.csv,application/json,text/csv"
            hidden
            onChange={(e) => {
              const picked = e.target.files?.[0];
              if (!picked) return;
              importSlotRules(setId, picked)
                .then(applyDocument)
                .catch((err) => setError(err instanceof Error ? err.message : "Could not import"));
              e.target.value = "";
            }}
          />
        </label>
        <a className="c-btn sm" href={`/admin/template-sets/${setId}`}>Set details</a>
        {doc && doc.status !== "published" ? (
          <button className="c-btn sm solid" type="button" disabled={busy} onClick={() => void publish()}>Mark ready</button>
        ) : null}
      </div>
      {error ? <div className="c-note err" style={{ marginBottom: 14 }}>{error}</div> : null}
      {!doc ? <p className="c-muted">Loading…</p> : (
        <>
          <div className="file-tabs" role="tablist">
            {doc.files.map((item, index) => (
              <button
                key={item.file_id}
                type="button"
                className={item.file_id === fileId ? "on" : ""}
                onClick={() => {
                  setFileId(item.file_id);
                  setSlotName(null);
                }}
              >
                Sheet {index + 1}
              </button>
            ))}
          </div>
          {!file ? null : (
            <div className="rules">
              <div>
                <SlotSheet
                  file={file}
                  image={<AuthThumb url={file.thumbnail_url} alt="" className="cover" />}
                  selected={slotName}
                  onSelect={(s) => setSlotName(s.slot_name)}
                />
                <p className="c-muted" style={{ fontSize: 12.5, marginTop: 10 }}>
                  {file.filename} · {file.slots.filter((s) => !s.visible?.hidden).length} slots
                </p>
              </div>
              <div className="rule-side">
                {slot ? (
                  <SlotLayerInfoPanel
                    setId={setId}
                    fileId={file.file_id}
                    slotName={slot.slot_name}
                    view={slot.layer_info}
                    vocabulary={doc.layer_info_vocabulary}
                    onSaved={layerInfoSaved}
                  />
                ) : (
                  <div className="c-card" data-testid="slot-pick-hint">
                    <p className="c-muted" style={{ margin: 0 }}>Select a slot on the sheet.</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </AdminShell>
  );
}

"use client";

import { slotTitle } from "@/lib/review/slotInfo";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { AdminShell } from "@/components/thoranam/AdminShell";
import { AuthThumb } from "@/components/thoranam/FileReport";
import { SlotLayerInfoPanel } from "@/components/thoranam/SlotLayerInfoPanel";
import {
  downloadSlotRules,
  getSlotRules,
  importSlotRules,
  saveSlotRules,
  type LayerInfoView,
  type SlotRuleValues,
  type SlotRuleView,
  type SlotRulesDocument,
} from "@/lib/api";

const SOURCE_LABEL: Record<string, string> = {
  layer_name: "layer_name",
  geometry: "geometry",
  shape: "shape · needs briefing",
  empty: "empty · needs briefing",
  ui: "ui · saved override",
};

function sourceLabel(source?: string) {
  if (!source) return "empty · needs briefing";
  return SOURCE_LABEL[source] || source;
}

function needsBriefing(slot: SlotRuleView) {
  const people = slot.effective.roles || [];
  const tags = slot.effective.subject_tags || [];
  return people.length === 0 && tags.length === 0 && (slot.read_from === "shape" || slot.field_sources.roles === "empty" || slot.field_sources.roles === "shape");
}

function Field({ label, source, children }: { label: string; source?: string; children: React.ReactNode }) {
  return (
    <div className="rule-field">
      <div className="rule-lab">
        <span>{label}</span>
        {source === "agib" ? null : <span className={`src ${source === "ui" ? "ui" : source === "empty" || source === "shape" ? "need" : ""}`}>{sourceLabel(source)}</span>}
      </div>
      {children}
    </div>
  );
}

export default function SlotRulesPage() {
  const params = useParams<{ id: string }>();
  const setId = Number(params.id);
  const [doc, setDoc] = useState<SlotRulesDocument | null>(null);
  const [fileId, setFileId] = useState<number | null>(null);
  const [slotName, setSlotName] = useState<string | null>(null);
  const [hoverSlot, setHoverSlot] = useState<string | null>(null);
  const [form, setForm] = useState<SlotRuleValues | null>(null);
  const [sources, setSources] = useState<Record<string, string>>({});
  const [extras, setExtras] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState("");
  const [problems, setProblems] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function applyDocument(next: SlotRulesDocument, keep?: { fileId: number; slotName: string }) {
    setDoc(next);
    setExtras(next.extra_subject_tags || []);
    setProblems(next.problems || []);
    const files = next.files.filter((file) => file.slots.length);
    const file = files.find((item) => item.file_id === (keep?.fileId ?? fileId)) || files[0] || next.files[0];
    if (!file) return;
    setFileId(file.file_id);
    // Slot details open only when a slot is clicked; on load or import nothing is preselected.
    const wanted = keep?.slotName ?? (file.file_id === fileId ? slotName : null);
    const slot = wanted ? file.slots.find((item) => item.slot_name === wanted) : undefined;
    if (slot) openSlot(slot, file.file_id);
    else { setSlotName(null); setForm(null); }
  }

  function openSlot(slot: SlotRuleView, nextFileId = fileId) {
    setFileId(nextFileId);
    setSlotName(slot.slot_name);
    setForm({
      roles: [...(slot.effective.roles || [])],
      optional_roles: [...(slot.effective.optional_roles || [])],
      exclude: [...(slot.effective.exclude || [])],
      requirement: slot.effective.requirement || null,
      subject_tags: [...(slot.effective.subject_tags || [])],
      compound_op: slot.effective.compound_op || "none",
      shot_type: slot.effective.shot_type || null,
      pose_type: slot.effective.pose_type || null,
      min_faces: slot.effective.min_faces ?? null,
      max_faces: slot.effective.max_faces ?? null,
      crosses_fold: Boolean(slot.effective.crosses_fold),
      treatment: [...(slot.effective.treatment || [])],
    });
    setSources({ ...slot.field_sources });
  }

  useEffect(() => {
    if (!Number.isFinite(setId)) return;
    getSlotRules(setId)
      .then((next) => applyDocument(next))
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load slot rules"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setId]);

  const file = doc?.files.find((item) => item.file_id === fileId) || null;
  const slot = file?.slots.find((item) => item.slot_name === slotName) || null;
  const tags = useMemo(() => {
    const base = doc?.vocabulary.subject_tags || [];
    return Array.from(new Set([...base, ...extras]));
  }, [doc, extras]);

  function edit<K extends keyof SlotRuleValues>(key: K, value: SlotRuleValues[K]) {
    setForm((current) => (current ? { ...current, [key]: value } : current));
    setSources((current) => ({ ...current, [key]: "ui" }));
  }

  function toggle(key: "roles" | "exclude" | "subject_tags" | "treatment" | "optional_roles", value: string) {
    if (!form) return;
    const has = form[key].includes(value);
    edit(key, has ? form[key].filter((item) => item !== value) : [...form[key], value]);
  }

  function addTag() {
    const tag = tagDraft.trim().toLowerCase().replace(/[\s-]+/g, "_");
    if (!tag) return;
    setExtras((current) => (current.includes(tag) ? current : [...current, tag]));
    setTagDraft("");
  }

  async function save() {
    if (!form || fileId == null || !slotName || !doc) return;
    setBusy(true);
    setError("");
    setNotice("");
    const wasPublished = doc.status === "published";
    try {
      const next = await saveSlotRules(setId, {
        extra_subject_tags: extras,
        slots: [{
          file_id: fileId,
          slot_name: slotName,
          ...form,
        }],
      });
      applyDocument(next, { fileId, slotName });
      const lines = [
        ...(next.problems || []),
        ...(next.unknown_slots || []).map((name) => `Slot ${name} is not in this set.`),
        ...(next.rejected_tags || []).map((tag) => `The tag '${tag}' is not a slug. Use letters, numbers, and underscores.`),
      ];
      setProblems(lines);
      if (wasPublished && next.status === "draft") {
        setNotice("This set was published. The problems below sent it back to draft. Fix the slots, then publish it again.");
      } else if (lines.length) {
        setNotice("Saved. Album fill will use these values. The sentences below still need a fix.");
      } else {
        setNotice("Saved. Album fill will use these values.");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the slot rules");
    } finally {
      setBusy(false);
    }
  }

  function layerInfoSaved(next: LayerInfoView) {
    setDoc((current) => current ? {
      ...current,
      files: current.files.map((item) => item.file_id !== fileId ? item : {
        ...item,
        slots: item.slots.map((s) => s.slot_name === slotName ? { ...s, layer_info: next } : s),
      }),
    } : current);
  }

  const aspect = file?.canvas?.width && file.canvas.height ? `${file.canvas.width} / ${file.canvas.height}` : "28 / 15";

  return (
    <AdminShell
      kicker="Admin · Slot rules"
      title={doc?.name || "Slot rules"}
      lede="Each Photoshop file has its own page. Click a window to set who or what it must show. The mark beside a field says where the value came from."
    >
      <div className="admin-actions" data-testid="rule-export">
        <button className="btn" type="button" data-testid="export-json" onClick={() => void downloadSlotRules(setId, "json")}>JSON</button>
        <button className="btn" type="button" data-testid="export-csv" onClick={() => void downloadSlotRules(setId, "csv")}>CSV</button>
        <label className="btn">
          Import
          <input
            type="file"
            accept=".json,.csv,application/json,text/csv"
            hidden
            onChange={(e) => {
              const picked = e.target.files?.[0];
              if (!picked) return;
              setBusy(true);
              importSlotRules(setId, picked)
                .then((next) => applyDocument(next))
                .catch((err) => setError(err instanceof Error ? err.message : "Could not import"))
                .finally(() => setBusy(false));
              e.target.value = "";
            }}
          />
        </label>
        <a className="btn" href={`/admin/template-sets/${setId}`}>Back to the set</a>
      </div>
      {error ? <div className="note" style={{ margin: "12px 0" }}>{error}</div> : null}
      {notice ? <div className="note" data-testid="rule-notice" style={{ margin: "12px 0" }}>{notice}</div> : null}
      {problems.length ? (
        <div className="note" data-testid="rule-problems" style={{ margin: "12px 0" }}>
          <div>
            {problems.map((problem) => <p key={problem} style={{ margin: "4px 0" }}>{problem}</p>)}
          </div>
        </div>
      ) : null}
      {!doc ? <div className="state loading-state" aria-busy="true"><span>Reading the slots</span></div> : (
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
                  setForm(null);
                }}
              >
                PSD {index + 1} · {item.filename}
              </button>
            ))}
          </div>
          {!file ? null : (
            <div className="rules">
              <div>
                <div className="rule-sheet" data-testid="rule-sheet" style={{ aspectRatio: aspect }}>
                  <AuthThumb url={file.thumbnail_url} alt="" className="cover" />
                  {file.slots.some((item) => item.visible) ? (
                    <svg className="rule-hits" viewBox="0 0 100 100" preserveAspectRatio="none">
                      {[...file.slots]
                        .filter((item) => !item.visible?.hidden)
                        .sort((a, b) => (a.visible?.stack ?? 0) - (b.visible?.stack ?? 0))
                        .map((item) => {
                          const box = item.highlight;
                          const brief = needsBriefing(item);
                          const d = item.visible?.path
                            || "M" + box.x_pct + " " + box.y_pct + " H" + (box.x_pct + box.w_pct) + " V" + (box.y_pct + box.h_pct) + " H" + box.x_pct + " Z";
                          return (
                            <path
                              key={item.slot_name}
                              d={d}
                              fillRule="evenodd"
                              className={"rule-hit " + (item.slot_name === slotName ? "on" : "") + " " + (brief ? "brief" : "")}
                              role="button"
                              tabIndex={0}
                              aria-label={slotTitle(item.slot_name)}
                              data-testid="slot-hit"
                              data-slot={item.slot_name}
                              onMouseEnter={() => setHoverSlot(item.slot_name)}
                              onMouseLeave={() => setHoverSlot((cur) => (cur === item.slot_name ? null : cur))}
                              onClick={() => openSlot(item, file.file_id)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  openSlot(item, file.file_id);
                                }
                              }}
                            />
                          );
                        })}
                      {/* Highlight: tint only where no slot drawn above hides it; gold line only on the slot's own outer edge. */}
                      {[...file.slots]
                        .filter((item) => !item.visible?.hidden && item.visible?.outline)
                        .map((item) => {
                          const on = item.slot_name === slotName || item.slot_name === hoverSlot;
                          const clip = "slot-clip-" + file.file_id + "-" + item.slot_name;
                          return (
                            <g key={"hl-" + item.slot_name} className={"rule-hl" + (on ? " on" : "")} data-hl={item.slot_name} pointerEvents="none">
                              <defs>
                                <clipPath id={clip} clipPathUnits="userSpaceOnUse">
                                  <path d={item.visible?.shown || item.visible?.outline || ""} clipRule="evenodd" />
                                </clipPath>
                              </defs>
                              <path className="rule-hl-tint" d={item.visible?.shown || ""} fillRule="evenodd" />
                              <path className="rule-hl-line" d={item.visible?.outline || ""} fillRule="evenodd" clipPath={"url(#" + clip + ")"} />
                            </g>
                          );
                        })}
                    </svg>
                  ) : file.slots.map((item) => {
                    const box = item.highlight;
                    const brief = needsBriefing(item);
                    return (
                      <button
                        key={item.slot_name}
                        type="button"
                        className={"rule-hit " + (item.slot_name === slotName ? "on" : "") + " " + (brief ? "brief" : "")}
                        style={{ left: box.x_pct + "%", top: box.y_pct + "%", width: box.w_pct + "%", height: box.h_pct + "%" }}
                        aria-label={slotTitle(item.slot_name)}
                        data-testid="slot-hit"
                        onClick={() => openSlot(item, file.file_id)}
                      />
                    );
                  })}
                </div>
                {file.slots.length === 0 ? <div className="note" style={{ marginTop: 12 }}>This file was not accepted, so it has no slots to brief.</div> : null}
              </div>
              {!(form && slot) ? (
                <div className="rule-side">
                  <div className="card pad rule-pick-hint" data-testid="slot-pick-hint">
                    <p className="muted" style={{ margin: 0 }}>Click a window on the sheet to see its slot info.</p>
                  </div>
                </div>
              ) : null}
              {form && slot ? (
                <div className="rule-side">
                <SlotLayerInfoPanel
                  setId={setId}
                  fileId={file.file_id}
                  slotName={slot.slot_name}
                  view={slot.layer_info}
                  vocabulary={doc.layer_info_vocabulary}
                  onSaved={layerInfoSaved}
                />
                <form
                  className="card pad rule-form"
                  data-testid="slot-form"
                  onSubmit={(e) => { e.preventDefault(); void save(); }}
                >
                  <h2 className="h2" style={{ fontSize: 28 }}>{slotTitle(slot.slot_name)}</h2>
                  {needsBriefing(slot) ? <p className="note" data-testid="needs-briefing">This window is only a shape. It needs a briefing before a photo can be chosen.</p> : null}
                  <Field label="Required people" source={sources.roles}>
                    <div className="rule-picks">
                      {(doc.vocabulary.roles || []).map((role) => (
                        <button key={role.key} type="button" className={form.roles.includes(role.key) ? "on" : ""} onClick={() => toggle("roles", role.key)}>{role.label}</button>
                      ))}
                    </div>
                  </Field>
                  <Field label="Optional people" source={sources.optional_roles}>
                    <div className="rule-picks">
                      {(doc.vocabulary.roles || []).map((role) => (
                        <button key={role.key} type="button" className={form.optional_roles.includes(role.key) ? "on" : ""} onClick={() => toggle("optional_roles", role.key)}>{role.label}</button>
                      ))}
                    </div>
                  </Field>
                  <Field label="Excluded" source={sources.exclude}>
                    <div className="rule-picks">
                      {(doc.vocabulary.roles || []).map((role) => (
                        <button key={role.key} type="button" className={form.exclude.includes(role.key) ? "on" : ""} onClick={() => toggle("exclude", role.key)}>{role.label}</button>
                      ))}
                    </div>
                  </Field>
                  <Field label="Requirement" source={sources.requirement}>
                    <div className="rule-picks">
                      {(doc.vocabulary.requirements || ["required", "optional"]).map((item) => (
                        <button key={item} type="button" className={form.requirement === item ? "on" : ""} onClick={() => edit("requirement", item)}>{item === "required" ? "Required" : "Optional"}</button>
                      ))}
                    </div>
                  </Field>
                  <Field label="Subject tags" source={sources.subject_tags}>
                    <div className="rule-picks">
                      {tags.map((tag) => (
                        <button key={tag} type="button" className={form.subject_tags.includes(tag) ? "on" : ""} onClick={() => toggle("subject_tags", tag)}>{tag.replace(/_/g, " ")}</button>
                      ))}
                    </div>
                    <div className="add-tag">
                      <input aria-label="Add subject tag" value={tagDraft} placeholder="new tag" onChange={(e) => setTagDraft(e.target.value)} />
                      <button type="button" className="btn" onClick={addTag}>Add tag</button>
                    </div>
                  </Field>
                  <Field label="Edit notes" source={sources.treatment}>
                    <div className="rule-picks" data-testid="treatment-picks">
                      {(doc.vocabulary.treatments || []).map((token) => (
                        <button
                          key={token}
                          type="button"
                          className={form.treatment.includes(token) ? "on" : ""}
                          onClick={() => toggle("treatment", token)}
                        >
                          {token.replace(/_/g, " ")}
                        </button>
                      ))}
                    </div>
                  </Field>
                  <Field label="Compound" source={sources.compound_op}>
                    <div className="rule-picks">
                      {(doc.vocabulary.compound_ops || ["none", "union", "subtract"]).map((item) => (
                        <button key={item} type="button" className={form.compound_op === item ? "on" : ""} onClick={() => edit("compound_op", item)}>{item}</button>
                      ))}
                    </div>
                  </Field>
                  <Field label="Shot type" source={sources.shot_type}>
                    <div className="rule-picks">
                      <button type="button" className={!form.shot_type ? "on" : ""} onClick={() => edit("shot_type", null)}>None</button>
                      {(doc.vocabulary.shot_types || []).map((item) => (
                        <button key={item} type="button" className={form.shot_type === item ? "on" : ""} onClick={() => edit("shot_type", item)}>{item.replace(/_/g, " ")}</button>
                      ))}
                    </div>
                  </Field>
                  <Field label="Pose" source={sources.pose_type}>
                    <div className="rule-picks">
                      <button type="button" className={!form.pose_type ? "on" : ""} onClick={() => edit("pose_type", null)}>None</button>
                      {(doc.vocabulary.pose_types || []).map((item) => (
                        <button key={item} type="button" className={form.pose_type === item ? "on" : ""} onClick={() => edit("pose_type", item)}>{item.replace(/_/g, " ")}</button>
                      ))}
                    </div>
                  </Field>
                  <Field label="Crosses the fold" source={sources.crosses_fold}>
                    <label className="fold-check">
                      <input type="checkbox" checked={form.crosses_fold} onChange={(e) => edit("crosses_fold", e.target.checked)} />
                      The photo continues across the centre of the page
                    </label>
                  </Field>
                  <button className="btn warm" type="submit" disabled={busy} data-testid="save-rules">{busy ? "Saving…" : "Save this slot"}</button>
                </form>
                </div>
              ) : null}
            </div>
          )}
        </>
      )}
    </AdminShell>
  );
}

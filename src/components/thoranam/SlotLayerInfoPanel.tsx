"use client";

import { useEffect, useMemo, useState } from "react";
import {
  LayerInfoInvalid,
  saveSlotLayerInfo,
  type LayerInfo,
  type LayerInfoError,
  type LayerInfoView,
  type LayerInfoVocabulary,
} from "@/lib/api";

const SOURCE_LABEL: Record<string, string> = {
  psd: "from the PSD layer",
  template: "admin edit · all albums",
  manifest: "from the golden manifest · admin",
  album: "album edit · this album",
  none: "not set",
};
const FALLBACK_ROLES = [
  { key: "bride", label: "Bride" },
  { key: "groom", label: "Groom" },
  { key: "fam", label: "Family" },
  { key: "frd", label: "Friend" },
  { key: "nbr", label: "Neighbour" },
  { key: "col", label: "Colleague" },
  { key: "priest", label: "Priest" },
];
const FALLBACK_EDITS = ["natural", "warm tone", "b&w"];

type Term = { role: string; relation: string };

function countText(min: string, max: string) {
  const lo = min.trim();
  const hi = max.trim();
  if (!lo) return "";
  if (hi === "+") return "(" + lo + "+)";
  if (!hi || hi === lo) return "(" + lo + ")";
  return "(" + lo + "-" + hi + ")";
}

export function ruleString(none: boolean, terms: Term[], objects: string[], min: string, max: string) {
  if (none) return "none";
  const parts = terms.map((t) => (t.relation.trim() ? t.role + ":" + t.relation.trim().toLowerCase() : t.role));
  for (const label of objects) parts.push("obj:" + label);
  if (!parts.length) return "";
  return parts.join("+") + (terms.length ? countText(min, max) : "");
}

function stateFrom(info: LayerInfo | null) {
  const rule = info?.rule || null;
  return {
    placing: info?.placing || info?.fields?.placing || "",
    none: Boolean(rule?.none),
    terms: (rule?.people || []).map((p) => ({ role: p.role, relation: p.relation || "" })),
    objects: [...(rule?.objects || [])],
    min: rule?.count ? String(rule.count.min) : "",
    max: rule?.count ? (rule.count.max == null ? "+" : String(rule.count.max)) : "",
    edit: info?.edit?.preset || "natural",
  };
}

function Value({ label, value, testId }: { label: string; value: string | null | undefined; testId: string }) {
  return (
    <div className="slot-info-row">
      <span className="slot-info-key">{label}</span>
      <span className={value ? "slot-info-val" : "slot-info-val empty"} data-testid={testId}>{value || "—"}</span>
    </div>
  );
}

export function SlotLayerInfoPanel({
  setId,
  fileId,
  slotName,
  view,
  vocabulary,
  onSaved,
  saver,
  registered,
}: {
  setId: number;
  fileId: number;
  slotName: string;
  view: LayerInfoView | undefined;
  vocabulary?: LayerInfoVocabulary;
  onSaved: (next: LayerInfoView) => void;
  /** Album flow: save for this album only instead of the template. */
  saver?: (body: { placing?: string | null; rule?: string | null; edit?: string | null; reset?: boolean }) => Promise<LayerInfoView>;
  /** Registered people and objects/places, offered as one-click picks for the rule. */
  registered?: Array<{ label: string; role?: string; relation?: string; object?: string }>;
}) {
  const effective = view?.effective || null;
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(() => stateFrom(effective));
  const [objDraft, setObjDraft] = useState("");
  const [errors, setErrors] = useState<LayerInfoError[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    setEditing(false);
    setErrors([]);
    setNotice("");
  }, [slotName, fileId]);

  useEffect(() => {
    setForm(stateFrom(effective));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  useEffect(() => {
    setErrors([]);
  }, [form]);

  const roles = vocabulary?.roles?.length ? vocabulary.roles : FALLBACK_ROLES;
  const edits = vocabulary?.edits?.length ? vocabulary.edits : FALLBACK_EDITS;
  const rule = useMemo(() => ruleString(form.none, form.terms, form.objects, form.min, form.max), [form]);
  const psdErrors = view?.psd?.errors || [];
  const source = view?.source || "none";

  function addRole(role: string) {
    setForm((f) => ({ ...f, none: false, terms: [...f.terms, { role, relation: "" }] }));
  }
  function setRelation(index: number, relation: string) {
    setForm((f) => ({ ...f, terms: f.terms.map((t, i) => (i === index ? { ...t, relation } : t)) }));
  }
  function removeTerm(index: number) {
    setForm((f) => ({ ...f, terms: f.terms.filter((_, i) => i !== index) }));
  }
  function addObject() {
    const label = objDraft.trim().toLowerCase().replace(/\s+/g, " ");
    if (!label) return;
    setForm((f) => ({ ...f, none: false, objects: f.objects.includes(label) ? f.objects : [...f.objects, label] }));
    setObjDraft("");
  }

  async function submit(reset = false) {
    setBusy(true);
    setErrors([]);
    setNotice("");
    try {
      const body = reset ? { reset: true } : { placing: form.placing, rule, edit: form.edit };
      const next = saver ? await saver(body) : (await saveSlotLayerInfo(setId, fileId, slotName, body)).layer_info;
      onSaved(next);
      setEditing(false);
      setNotice(reset ? "Back to the template value." : saver ? "Saved for this album." : "Saved for every album made from this set.");
    } catch (e) {
      if (e instanceof LayerInfoInvalid) setErrors(e.errors);
      else setErrors([{ field: "info", message: e instanceof Error ? e.message : "Could not save" }]);
    } finally {
      setBusy(false);
    }
  }

  const byField = (field: string) => errors.filter((e) => e.field === field);

  return (
    <section className="card pad slot-info" data-testid="slot-info-panel">
      <div className="rule-lab">
        <h3 className="h3" style={{ margin: 0 }}>Slot info</h3>
        <span className={"src " + (source === "none" ? "need" : source === "psd" ? "" : "ui")} data-testid="slot-info-source">{SOURCE_LABEL[source]}</span>
      </div>
      {view?.psd?.base_name ? <p className="slot-info-layer">Layer: {view.psd.base_name}</p> : null}
      <Value label="Placing" value={effective?.placing} testId="slot-info-placing" />
      <Value label="Rule" value={effective?.rule?.text} testId="slot-info-rule" />
      <Value label="Edit" value={effective?.edit?.text} testId="slot-info-edit" />
      {effective?.rule && !effective.rule.none ? (
        <div className="slot-info-people" data-testid="slot-info-people">
          {effective.rule.people.map((p, i) => (
            <span key={i} className="src">{p.role}{p.relation ? " · " + p.relation : ""}</span>
          ))}
          {effective.rule.objects.map((o) => <span key={o} className="src">obj · {o}</span>)}
          {effective.rule.count ? (
            <span className="src">{effective.rule.count.max == null ? effective.rule.count.min + "+ people" : effective.rule.count.min === effective.rule.count.max ? effective.rule.count.min + " people" : effective.rule.count.min + "–" + effective.rule.count.max + " people"}</span>
          ) : null}
        </div>
      ) : null}
      {source === "psd" || source === "none" ? null : view?.psd?.canonical ? (
        <p className="slot-info-layer">PSD said: {view.psd.canonical}</p>
      ) : null}
      {psdErrors.length ? (
        <div className="note" data-testid="slot-info-psd-errors">
          <div>
            <p style={{ margin: "2px 0", fontWeight: 600 }}>The layer name has problems:</p>
            {psdErrors.map((e, i) => <p key={i} style={{ margin: "2px 0" }}>{e.field}: {e.message}</p>)}
          </div>
        </div>
      ) : null}
      {notice ? <div className="note" data-testid="slot-info-notice">{notice}</div> : null}
      {!editing ? (
        <div className="admin-actions" style={{ marginTop: 4 }}>
          <button className="btn" type="button" data-testid="slot-info-edit-open" onClick={() => setEditing(true)}>Edit slot info</button>
          {(saver ? view?.album_override : view?.template_override) ? <button className="btn" type="button" disabled={busy} onClick={() => void submit(true)}>Use the PSD value</button> : null}
        </div>
      ) : (
        <form className="slot-info-form" data-testid="slot-info-form" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
          <div className="rule-field">
            <div className="rule-lab"><span>Placing</span><span className="src">shot + framing</span></div>
            <input aria-label="Placing" data-testid="slot-info-placing-input" value={form.placing} placeholder="friends group (wide)" onChange={(e) => setForm((f) => ({ ...f, placing: e.target.value }))} />
            {byField("placing").map((e, i) => <p key={i} className="slot-info-error">{e.message}</p>)}
          </div>
          <div className="rule-field">
            <div className="rule-lab"><span>Rule · who must be in the photo</span></div>
            {registered?.length ? (
              <div className="rule-picks" data-testid="slot-info-registered">
                {registered.map((r) => (
                  <button
                    key={r.label + (r.role || r.object || "")}
                    type="button"
                    onClick={() => r.object
                      ? setForm((f) => ({ ...f, none: false, objects: f.objects.includes(r.object!) ? f.objects : [...f.objects, r.object!] }))
                      : setForm((f) => ({ ...f, none: false, terms: [...f.terms, { role: r.role || "fam", relation: r.relation || "" }] }))}
                  >
                    + {r.label}
                  </button>
                ))}
              </div>
            ) : null}
            <div className="rule-picks" data-testid="slot-info-role-chips">
              {roles.map((role) => (
                <button key={role.key} type="button" onClick={() => addRole(role.key)}>+ {role.label}</button>
              ))}
              <button type="button" className={form.none ? "on" : ""} onClick={() => setForm((f) => ({ ...f, none: !f.none, terms: [], objects: [], min: "", max: "" }))}>none</button>
            </div>
            {form.terms.map((term, index) => (
              <div key={index} className="slot-info-term">
                <span className="src ui">{term.role}</span>
                <input aria-label={"Relation for " + term.role} value={term.relation} placeholder="relation (optional), e.g. bride uncle" onChange={(e) => setRelation(index, e.target.value)} />
                <button type="button" className="btn" onClick={() => removeTerm(index)} aria-label={"Remove " + term.role}>×</button>
              </div>
            ))}
            {form.objects.map((label) => (
              <div key={label} className="slot-info-term">
                <span className="src ui">obj · {label}</span>
                <button type="button" className="btn" onClick={() => setForm((f) => ({ ...f, objects: f.objects.filter((o) => o !== label) }))}>×</button>
              </div>
            ))}
            <div className="add-tag">
              <input aria-label="Object or place" value={objDraft} placeholder="object / place, e.g. marriage building" onChange={(e) => setObjDraft(e.target.value)} />
              <button type="button" className="btn" onClick={addObject}>Add obj</button>
            </div>
            <div className="slot-info-count">
              <span>People</span>
              <input aria-label="Minimum people" inputMode="numeric" value={form.min} placeholder="min" disabled={form.none} onChange={(e) => setForm((f) => ({ ...f, min: e.target.value.replace(/[^0-9]/g, "") }))} />
              <span>to</span>
              <input aria-label="Maximum people" value={form.max} placeholder="max or +" disabled={form.none} onChange={(e) => setForm((f) => ({ ...f, max: e.target.value.replace(/[^0-9+]/g, "") }))} />
            </div>
            <p className="slot-info-layer" data-testid="slot-info-rule-preview">rule: {rule || "—"}</p>
            {byField("rule").map((e, i) => <p key={i} className="slot-info-error" data-testid="slot-info-rule-error">{e.message}</p>)}
          </div>
          <div className="rule-field">
            <div className="rule-lab"><span>Edit</span></div>
            <select aria-label="Edit preset" data-testid="slot-info-edit-select" value={form.edit} onChange={(e) => setForm((f) => ({ ...f, edit: e.target.value }))}>
              {edits.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
            {byField("edit").map((e, i) => <p key={i} className="slot-info-error">{e.message}</p>)}
          </div>
          {byField("info").map((e, i) => <p key={i} className="slot-info-error">{e.message}</p>)}
          <div className="admin-actions">
            <button className="btn warm" type="submit" disabled={busy} data-testid="slot-info-save">{busy ? "Saving…" : "Save slot info"}</button>
            <button className="btn" type="button" onClick={() => { setEditing(false); setErrors([]); setForm(stateFrom(effective)); }}>Cancel</button>
          </div>
        </form>
      )}
    </section>
  );
}

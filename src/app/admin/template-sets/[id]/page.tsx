"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { AdminShell } from "@/components/thoranam/AdminShell";
import { FileReportList } from "@/components/thoranam/FileReport";
import {
  ApiError,
  archiveTemplateSet,
  deleteTemplateSet,
  getAdminTemplateSet,
  publishTemplateSet,
  replaceTemplateFile,
  unpublishTemplateSet,
  updateTemplateSetTags,
  type TemplateSet,
} from "@/lib/api";
import { EVENT_OPTIONS, categoryLabel } from "@/lib/eventCategories";
import { eventTitle, sizeLabel } from "@/lib/templateCatalog";

export default function TemplateSetDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const setId = Number(params.id);
  const [set, setSet] = useState<TemplateSet | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  const [editing, setEditing] = useState(false);
  const [ev, setEv] = useState("wedding");
  const [cats, setCats] = useState<string[]>([]);

  async function load() {
    const row = await getAdminTemplateSet(setId);
    setSet(row);
  }

  useEffect(() => {
    if (!Number.isFinite(setId)) return;
    load().catch((e) => setError(e instanceof Error ? e.message : "Could not open this set"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setId]);

  const rejected = (set?.files || []).filter((file) => file.status !== "accepted");
  const accepted = (set?.files || []).filter((file) => file.status === "accepted");
  const canPublish = Boolean(set && accepted.length > 0 && rejected.length === 0 && set.status !== "published");

  async function run(label: string, action: () => Promise<TemplateSet | void>) {
    setBusy(label);
    setError("");
    setNotice("");
    try {
      const next = await action();
      if (next) setSet(next);
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        setNotice(label === "delete"
          ? "A ready set cannot be deleted. Unpublish it first."
          : e.message);
      } else {
        setError(e instanceof Error ? e.message : "That action failed");
      }
    } finally {
      setBusy("");
    }
  }

  return (
    <AdminShell
      title={set?.name || "Template set"}
      step={set?.status === "published" ? 3 : 2}
      lede={set ? [eventTitle(set.event), ...(set.categories || []).map((c) => c.replace(/_/g, " "))].join(" · ") + ` · ${sizeLabel(set.size)}` : ""}
    >
      {error ? <div className="note" style={{ marginBottom: 12 }}>{error}</div> : null}
      {notice ? <div className="note" data-testid="delete-notice" style={{ marginBottom: 12 }}>{notice}</div> : null}
      {!set ? <p className="muted">Loading…</p> : (
        <>
          <div className="chips" style={{ marginBottom: 14 }}>
            <span className={`chip ${set.status === "published" ? "ok" : "warm"}`}>{set.status === "published" ? "ready" : set.status}</span>
            <span className="chip">{accepted.length} accepted</span>
            {rejected.length ? <span className="chip req">{rejected.length} rejected</span> : null}
            
          </div>
          <div className="admin-actions">
            <a className="btn warm" href={`/admin/template-sets/${set.id}/rules`} data-testid="slot-rules">Verify slot info</a>
            <button
              className="btn warm"
              type="button"
              data-testid="publish"
              disabled={!canPublish || Boolean(busy)}
              onClick={() => void run("publish", () => publishTemplateSet(set.id))}
            >
              <span>{set.status === "published" ? "Ready" : "Mark ready"}</span>
            </button>
            <button className="btn" type="button" disabled={set.status !== "published" || Boolean(busy)} onClick={() => { if (window.confirm("Unpublish this set? Users will not see it until it is marked ready again.")) void run("unpublish", () => unpublishTemplateSet(set.id)); }}>Unpublish</button>
            <button className="btn" type="button" disabled={set.status === "archived" || Boolean(busy)} onClick={() => { if (window.confirm("Archive this set?")) void run("archive", () => archiveTemplateSet(set.id)); }}>Archive</button>
            <button
              className="btn"
              type="button"
              data-testid="delete-set"
              disabled={Boolean(busy)}
              onClick={() => {
                if (!window.confirm("Delete this template set? This cannot be undone.")) return;
                void run("delete", async () => {
                  await deleteTemplateSet(set.id);
                  router.push("/admin/template-sets");
                });
              }}
            >
              Delete
            </button>
          </div>
          <section className="c-card" data-testid="set-details" style={{ margin: "18px 0" }}>
            <div className="c-actions" style={{ justifyContent: "space-between" }}>
              <div>
                <h2 style={{ margin: 0 }}>Event &amp; categories</h2>
                <p className="sub" style={{ margin: "4px 0 0" }}>{[eventTitle(set.event), ...(set.categories || []).map(categoryLabel)].join(" · ")}</p>
              </div>
              {!editing ? (
                <button className="c-btn sm" type="button" data-testid="edit-details" onClick={() => { setEv(set.event || "wedding"); setCats(set.categories || []); setEditing(true); }}>Edit details</button>
              ) : null}
            </div>
            {editing ? (
              <div style={{ marginTop: 16, display: "grid", gap: 14 }}>
                <div className="c-chips">
                  {EVENT_OPTIONS.map((o) => (
                    <button key={o.slug} type="button" className={"c-chip" + (o.slug === ev ? " on" : "")} onClick={() => { setEv(o.slug); setCats([]); }}>{o.title}</button>
                  ))}
                </div>
                <div className="c-chips">
                  {(EVENT_OPTIONS.find((o) => o.slug === ev) || EVENT_OPTIONS[0]).categories.map((c) => (
                    <button key={c} type="button" className={"c-chip" + (cats.includes(c) ? " on" : "")} onClick={() => setCats((l) => (l.includes(c) ? l.filter((x) => x !== c) : [...l, c]))}>{categoryLabel(c)}</button>
                  ))}
                </div>
                <div className="c-actions">
                  <button className="c-btn sm solid" type="button" data-testid="save-details" disabled={Boolean(busy)} onClick={() => void run("details", async () => { const next = await updateTemplateSetTags(set.id, ev, cats); setEditing(false); setNotice("Details saved."); return next; })}>Save details</button>
                  <button className="c-btn sm ghost" type="button" onClick={() => setEditing(false)}>Cancel</button>
                </div>
              </div>
            ) : null}
          </section>
                    <FileReportList
            files={set.files}
            onReplace={(fileId, file) => {
              void run("replace", () => replaceTemplateFile(set.id, fileId, file));
            }}
          />
        </>
      )}
    </AdminShell>
  );
}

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
  type TemplateSet,
} from "@/lib/api";
import { eventTitle, lookTitle, sizeLabel } from "@/lib/templateCatalog";

export default function TemplateSetDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const setId = Number(params.id);
  const [set, setSet] = useState<TemplateSet | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");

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
          ? "Delete returned 409. A published set cannot be deleted. Unpublish it first. It stays in the catalog for event owners until then."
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
      kicker="Admin · Set"
      title={set?.name || "Template set"}
      lede={set ? `${eventTitle(set.event)} · ${lookTitle(set.look)} · ${set.orientation} · ${sizeLabel(set.size)} · version ${set.version}` : "Loading the set, including drafts."}
    >
      {error ? <div className="note" style={{ marginBottom: 12 }}>{error}</div> : null}
      {notice ? <div className="note" data-testid="delete-notice" style={{ marginBottom: 12 }}>{notice}</div> : null}
      {!set ? <p className="muted">Loading…</p> : (
        <>
          <div className="chips" style={{ marginBottom: 14 }}>
            <span className={`chip ${set.status === "published" ? "ok" : "warm"}`}>{set.status}</span>
            <span className="chip">{accepted.length} accepted</span>
            {rejected.length ? <span className="chip req">{rejected.length} rejected</span> : null}
            {set.published_at ? <span className="chip mono">published {set.published_at.slice(0, 10)}</span> : null}
          </div>
          <div className="admin-actions">
            <a className="btn warm" href={`/admin/template-sets/${set.id}/rules`} data-testid="slot-rules">Slot rules</a>
            <button
              className="btn warm"
              type="button"
              data-testid="publish"
              disabled={!canPublish || Boolean(busy)}
              onClick={() => void run("publish", () => publishTemplateSet(set.id))}
            >
              <span>{set.status === "published" ? "Published" : "Publish"}</span>
            </button>
            <button className="btn" type="button" disabled={set.status !== "published" || Boolean(busy)} onClick={() => void run("unpublish", () => unpublishTemplateSet(set.id))}>Unpublish</button>
            <button className="btn" type="button" disabled={set.status === "archived" || Boolean(busy)} onClick={() => void run("archive", () => archiveTemplateSet(set.id))}>Archive</button>
            <button
              className="btn"
              type="button"
              data-testid="delete-set"
              disabled={Boolean(busy)}
              onClick={() => void run("delete", async () => {
                await deleteTemplateSet(set.id);
                router.push("/admin/template-sets");
              })}
            >
              Delete
            </button>
          </div>
          {!canPublish && set.status !== "published" ? (
            <div className="note" data-testid="publish-block" style={{ margin: "12px 0" }}>
              Publish stays off until every file is accepted{rejected.length ? ` (${rejected.length} still rejected)` : accepted.length ? "" : " (no accepted PSD yet)"}.
            </div>
          ) : null}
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

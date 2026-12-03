"use client";

import { useEffect, useState } from "react";
import { AdminShell } from "@/components/thoranam/AdminShell";
import { AuthThumb } from "@/components/thoranam/FileReport";
import { listAdminTemplateSets, type TemplateSet } from "@/lib/api";
import { TEMPLATE_EVENTS, TEMPLATE_LOOKS, TEMPLATE_ORIENTATIONS, TEMPLATE_SIZES, TEMPLATE_STATUSES, eventTitle, lookTitle, sizeLabel } from "@/lib/templateCatalog";

const EMPTY = { event: "", look: "", orientation: "", size: "", status: "" };

export default function AdminTemplateSetsPage() {
  const [filters, setFilters] = useState(EMPTY);
  const [sets, setSets] = useState<TemplateSet[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancel = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    listAdminTemplateSets(filters)
      .then((rows) => { if (!cancel) { setSets(rows); setError(""); } })
      .catch((e) => { if (!cancel) setError("The template sets could not be listed. Reload to try again."); })
      .finally(() => { if (!cancel) setLoading(false); });
    return () => { cancel = true; };
  }, [filters]);

  function setFilter(key: keyof typeof EMPTY, value: string) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  return (
    <AdminShell
      kicker="Admin · Template sets"
      title="Premium sets"
      lede="Several sets can share one event, look, orientation and size. Drafts stay here until every PSD is accepted and you publish."
    >
      <div className="admin-filters" data-testid="admin-filters">
        <select aria-label="Event" value={filters.event} onChange={(e) => setFilter("event", e.target.value)}>
          <option value="">All events</option>
          {TEMPLATE_EVENTS.map((event) => <option key={event.slug} value={event.slug}>{event.title}</option>)}
        </select>
        <select aria-label="Look" value={filters.look} onChange={(e) => setFilter("look", e.target.value)}>
          <option value="">All looks</option>
          {TEMPLATE_LOOKS.map((look) => <option key={look.id} value={look.id}>{look.title}</option>)}
        </select>
        <select aria-label="Orientation" value={filters.orientation} onChange={(e) => setFilter("orientation", e.target.value)}>
          <option value="">All orientations</option>
          {TEMPLATE_ORIENTATIONS.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
        </select>
        <select aria-label="Size" value={filters.size} onChange={(e) => setFilter("size", e.target.value)}>
          <option value="">All sizes</option>
          {TEMPLATE_SIZES.map((size) => <option key={size} value={size}>{sizeLabel(size)}</option>)}
        </select>
        <select aria-label="Status" value={filters.status} onChange={(e) => setFilter("status", e.target.value)}>
          <option value="">All statuses</option>
          {TEMPLATE_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
        </select>
      </div>
      {error ? <div className="note" style={{ marginBottom: 14 }}>{error}</div> : null}
      {loading ? <p className="muted">Loading sets…</p> : (
        <div className="sheets" data-testid="admin-list">
          {sets.length === 0 ? <div className="note">No template sets match these filters.</div> : sets.map((set) => {
            const accepted = set.files.filter((file) => file.status === "accepted").length;
            const rejected = set.files.filter((file) => file.status !== "accepted").length;
            return (
              <a key={set.id} href={`/admin/template-sets/${set.id}`} className="card sheet admin-card" data-testid="set-card">
                <div className="spread">
                  <AuthThumb url={set.files.find((file) => file.thumbnail_url)?.thumbnail_url || null} alt="" className="cover" />
                </div>
                <div className="body">
                  <h3>
                    <span>{set.name}</span>
                    <span className={`chip ${set.status === "published" ? "ok" : set.status === "archived" ? "" : "warm"}`}>{set.status}</span>
                  </h3>
                  <div className="specs">
                    <span>{eventTitle(set.event)}</span>
                    <span>{lookTitle(set.look)}</span>
                    <span>{set.orientation}</span>
                    <span>{sizeLabel(set.size)}</span>
                    <span>v{set.version}</span>
                    <span>{accepted} accepted</span>
                    {rejected ? <span>{rejected} rejected</span> : null}
                  </div>
                </div>
              </a>
            );
          })}
        </div>
      )}
    </AdminShell>
  );
}

"use client";

import Link from "next/link";
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { activityApi, getAccess, type ActivityFilters, type ActivityRow } from "@/lib/api";
import { Lockup } from "@/components/thoranam/Mark";

const CATEGORIES = [
  { key: "", label: "All" },
  { key: "auth", label: "Sign-ins" },
  { key: "page", label: "Page views" },
  { key: "action", label: "Actions" },
  { key: "client", label: "In-app events" },
  { key: "visit", label: "Visits" },
  { key: "bot", label: "Automated access attempts" },
  { key: "security", label: "Security" },
];

const fmt = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: true,
});

function ist(v: unknown): string {
  if (!v) return "—";
  const d = new Date(String(v));
  return Number.isNaN(d.getTime()) ? String(v) : `${fmt.format(d)} IST`;
}

function s(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

function place(r: ActivityRow): string {
  const parts = [r.city, r.country].filter(Boolean).map(String);
  return parts.length ? parts.join(", ") : "unknown";
}

function device(r: ActivityRow): string {
  return [r.browser, r.os, r.device_type].filter(Boolean).map(String).join(" · ") || "unknown";
}

function eventTone(r: ActivityRow): string {
  const e = String(r.event || "");
  if (r.category === "bot" || /blocked|failed|devtools|printscreen|print|save-shortcut|concurrent/.test(e)) return "warn";
  if (e === "login-success") return "ok";
  return "";
}

export default function ActivityPage() {
  const router = useRouter();
  const [gate, setGate] = useState<"loading" | "ok" | "denied">("loading");
  const [filters, setFilters] = useState<ActivityFilters>({ limit: 200 });
  const [emails, setEmails] = useState<string[]>([]);
  const [summary, setSummary] = useState<Record<string, number>>({});
  const [alerts, setAlerts] = useState<ActivityRow[]>([]);
  const [delivery, setDelivery] = useState("");
  const [sessions, setSessions] = useState<ActivityRow[]>([]);
  const [events, setEvents] = useState<ActivityRow[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [openRow, setOpenRow] = useState<number | null>(null);

  useEffect(() => {
    if (!localStorage.getItem("album_builder_token")) {
      router.replace("/login");
      return;
    }
    getAccess()
      .then((a) => setGate(a.activity_admin ? "ok" : "denied"))
      .catch(() => router.replace("/login"));
  }, [router]);

  const load = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const [sum, al, se, ev] = await Promise.all([
        activityApi.summary(),
        activityApi.alerts(),
        activityApi.sessions({ email: filters.email, date_from: filters.date_from, date_to: filters.date_to }),
        activityApi.events(filters),
      ]);
      setEmails(sum.emails);
      setSummary(sum.last_24h);
      setAlerts(al.items);
      setDelivery(al.delivery);
      setSessions(se.items);
      setEvents(ev.items);
      setTotal(ev.total);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load activity");
    } finally {
      setBusy(false);
    }
  }, [filters]);

  useEffect(() => {
    if (gate === "ok") void load();
  }, [gate, load]);

  const set = (patch: Partial<ActivityFilters>) => setFilters((f) => ({ ...f, ...patch, offset: 0 }));
  const concurrent = useMemo(() => {
    const byEmail = new Map<string, number>();
    sessions.filter((x) => x.active).forEach((x) => byEmail.set(String(x.email), (byEmail.get(String(x.email)) || 0) + 1));
    return [...byEmail.entries()].filter(([, n]) => n > 1);
  }, [sessions]);

  return (
    <div className="app admin-app">
      <div className="main">
        <header className="topbar">
          <Lockup href="/dashboard" />
          <nav className="admin-nav" aria-label="Admin">
            <Link href="/admin/activity">Activity</Link>
            <Link href="/admin/template-sets">Template sets</Link>
            <a href="/dashboard">Studio</a>
          </nav>
          <span className="tb-sp" />
        </header>
        <main className="page act" id="studio-page">
          {gate === "loading" ? <p className="muted">Checking access…</p> : null}
          {gate === "denied" ? <div className="note">Access restricted. The Activity page is for the owner account only.</div> : null}
          {gate === "ok" ? (
            <>
              <div className="ph">
                <div>
                  <div className="kicker">Owner only</div>
                  <h1 className="h" style={{ fontSize: "clamp(32px, 4vw, 52px)" }}>Activity</h1>
                  <p className="lede">Who signed in, from which device and place, what they opened and did. All times in IST (Asia/Kolkata).</p>
                </div>
              </div>

              <section className="act-stats">
                {CATEGORIES.slice(1).map((c) => (
                  <button key={c.key} type="button" className={`act-stat ${filters.category === c.key ? "on" : ""}`} onClick={() => set({ category: filters.category === c.key ? "" : c.key })}>
                    <b>{summary[c.key] || 0}</b>
                    <span>{c.label} · 24h</span>
                  </button>
                ))}
              </section>

              <section className="act-card">
                <div className="act-head">
                  <h2>Security alerts</h2>
                  <span className="muted">
                    {delivery === "configured" ? "Also delivered by the configured notifier." : "No mail or webhook configured: alerts are shown here only."}
                  </span>
                </div>
                {concurrent.length ? (
                  <p className="act-warn">Concurrent sessions right now: {concurrent.map(([e, n]) => `${e} (${n})`).join(", ")}</p>
                ) : null}
                {alerts.length === 0 ? <p className="muted">No alerts yet.</p> : null}
                <div className="act-alerts">
                  {alerts.slice(0, 30).map((a) => (
                    <div key={String(a.id)} className={`act-alert ${String(a.severity)}`}>
                      <div>
                        <b>{s(a.kind)}</b> <span className="muted">{ist(a.time_ist)}</span>
                      </div>
                      <div>{s(a.message)}</div>
                      <div className="muted small">{a.ip ? `IP ${s(a.ip)} · ` : ""}{s(a.notified)}</div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="act-card act-filters">
                <label>
                  User
                  <select value={filters.email || ""} onChange={(e) => set({ email: e.target.value || undefined, session_id: undefined })}>
                    <option value="">Everyone</option>
                    {emails.map((e) => <option key={e} value={e}>{e}</option>)}
                  </select>
                </label>
                <label>
                  Type
                  <select value={filters.category || ""} onChange={(e) => set({ category: e.target.value || undefined })}>
                    {CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                  </select>
                </label>
                <label>
                  From (IST)
                  <input type="date" value={filters.date_from || ""} onChange={(e) => set({ date_from: e.target.value || undefined })} />
                </label>
                <label>
                  To (IST)
                  <input type="date" value={filters.date_to || ""} onChange={(e) => set({ date_to: e.target.value || undefined })} />
                </label>
                <label className="act-check">
                  <input type="checkbox" checked={!!filters.anonymous} onChange={(e) => set({ anonymous: e.target.checked })} />
                  Not signed in only
                </label>
                <div className="act-actions">
                  <button type="button" className="btn" onClick={() => void load()} disabled={busy}><span>{busy ? "Loading…" : "Refresh"}</span></button>
                  <button type="button" className="btn primary" onClick={() => void activityApi.downloadCsv({ ...filters, limit: undefined, offset: undefined })}><span>Export CSV</span></button>
                </div>
                {filters.session_id ? (
                  <p className="act-warn">Showing one session timeline. <button type="button" className="linkish" onClick={() => set({ session_id: undefined })}>Show all</button></p>
                ) : null}
              </section>
              {error ? <p className="note">{error}</p> : null}

              <section className="act-card">
                <div className="act-head"><h2>Sessions</h2><span className="muted">{sessions.length} shown · select one for its timeline</span></div>
                <div className="act-scroll">
                  <table className="act-table">
                    <thead>
                      <tr><th>User</th><th>Started</th><th>Last seen</th><th>Status</th><th>Device</th><th>Screen · TZ · Lang</th><th>IP · Place · Network</th><th>Events</th></tr>
                    </thead>
                    <tbody>
                      {sessions.map((x) => (
                        <tr key={String(x.id)} className={filters.session_id === x.id ? "sel" : ""} onClick={() => set({ session_id: String(x.id), category: undefined })}>
                          <td>{s(x.email)}</td>
                          <td>{ist(x.started_ist)}</td>
                          <td>{ist(x.last_seen_ist)}</td>
                          <td>{x.active ? <span className="pill ok">active</span> : <span className="pill">{s(x.ended_reason || "ended")}</span>}</td>
                          <td>{device(x)}</td>
                          <td>{[x.screen, x.timezone, x.language].map(s).join(" · ")}</td>
                          <td>{s(x.ip)} · {place(x)} · {x.network_flag === "tor" ? <span className="pill warn">Tor</span> : "VPN/Tor: unknown"}</td>
                          <td>{s(x.events)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="act-card">
                <div className="act-head"><h2>{filters.session_id ? "Session timeline" : "Timeline"}</h2><span className="muted">{events.length} of {total}</span></div>
                <div className="act-scroll">
                  <table className="act-table">
                    <thead>
                      <tr><th>Time</th><th>User</th><th>Type</th><th>Event</th><th>Page / path</th><th>Result</th><th>Device</th><th>IP · Place</th></tr>
                    </thead>
                    <tbody>
                      {events.map((r) => (
                        <Fragment key={String(r.id)}>
                          <tr className={eventTone(r)} onClick={() => setOpenRow(openRow === r.id ? null : Number(r.id))}>
                            <td>{ist(r.time_ist)}</td>
                            <td>{r.email ? s(r.email) : <span className="muted">not signed in</span>}</td>
                            <td>{s(r.category)}</td>
                            <td>{s(r.event)}</td>
                            <td className="act-path">{s(r.path)}</td>
                            <td>{r.status_code ? s(r.status_code) : r.duration_ms ? `${Math.round(Number(r.duration_ms) / 1000)} s` : "—"}</td>
                            <td>{device(r)}</td>
                            <td>{s(r.ip)} · {place(r)}{r.network_flag === "tor" ? " · Tor" : ""}</td>
                          </tr>
                          {openRow === r.id ? (
                            <tr className="act-detail">
                              <td colSpan={8}>
                                <div><b>User agent:</b> {s(r.user_agent)}</div>
                                <div><b>Screen · TZ · Lang:</b> {[r.screen, r.timezone, r.language].map(s).join(" · ")}</div>
                                <div><b>Referrer:</b> {s(r.referrer)} · <b>Session:</b> {s(r.session_id)}</div>
                                <div><b>Detail:</b> {s(r.detail)}</div>
                              </td>
                            </tr>
                          ) : null}
                        </Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
                {total > events.length ? (
                  <button type="button" className="btn" style={{ marginTop: 12 }} onClick={() => setFilters((f) => ({ ...f, limit: (f.limit || 200) + 200 }))}><span>Load more</span></button>
                ) : null}
              </section>
            </>
          ) : null}
        </main>
      </div>
    </div>
  );
}

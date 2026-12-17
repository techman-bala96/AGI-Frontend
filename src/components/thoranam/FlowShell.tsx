"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getAlbum, me } from "@/lib/api";
import { FLOW, hrefFor, stepIndex, type StepId } from "@/lib/flow";
import { Lockup } from "./Mark";

/** Page title. Words wrapped in *stars* used to be highlighted; the stars are dropped for a calm, single-colour title. */
export function Headline({ text }: { text: string }) {
  return <h1 className="h">{text.replace(/\*/g, "")}</h1>;
}

export function FlowShell({
  step,
  albumId,
  kicker,
  headline,
  lede,
  children,
  onNext,
  nextLabel,
  nextDisabled,
  meta,
  bare,
}: {
  step: StepId;
  albumId?: string | null;
  kicker?: string;
  headline: string;
  lede?: string;
  children: React.ReactNode;
  onNext?: () => void | Promise<void>;
  nextLabel?: string;
  nextDisabled?: boolean;
  meta?: string;
  bare?: boolean;
}) {
  const router = useRouter();
  const idx = stepIndex(step);
  const prev = idx > 0 ? FLOW[idx - 1] : null;
  const next = idx >= 0 && idx < FLOW.length - 1 ? FLOW[idx + 1] : null;
  const [albumTitle, setAlbumTitle] = useState("");
  const [initials, setInitials] = useState("");
  const [role, setRole] = useState("");
  const [busy, setBusy] = useState(false);
  void kicker;

  useEffect(() => {
    const token = localStorage.getItem("album_builder_token");
    if (!token && !bare) {
      router.replace("/login");
      return;
    }
    if (token) {
      me()
        .then((u) => {
          const name = u.full_name || u.email || "";
          const parts = name.split(/\s+|@/).filter(Boolean);
          setInitials((parts[0]?.[0] || "").toUpperCase() + (parts[1]?.[0] || "").toUpperCase());
          setRole(u.role || "");
        })
        .catch(() => setInitials(""));
    }
    if (albumId) {
      getAlbum(Number(albumId))
        .then((a) => setAlbumTitle(a.title || ""))
        .catch(() => setAlbumTitle(""));
    }
  }, [albumId, bare, router]);

  async function handleNext() {
    if (nextDisabled || busy) return;
    setBusy(true);
    try {
      if (onNext) await onNext();
      else if (next) router.push(hrefFor(next.id, albumId));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="c-app">
      {!bare && (
        <aside className="c-rail">
          <Lockup />
          {albumTitle ? (
            <div className="c-album">
              <small>Album</small>
              <b>{albumTitle}</b>
            </div>
          ) : null}
          <ol className="c-steps" aria-label="Album steps">
            {FLOW.map((s, i) => (
              <li key={s.id}>
                <a className={i === idx ? "on" : i < idx ? "done" : ""} href={hrefFor(s.id, albumId)} aria-current={i === idx ? "step" : undefined}>
                  <span className="n">{i + 1}</span>
                  <span className="t">
                    {s.label}
                    <small>{s.hint}</small>
                  </span>
                </a>
              </li>
            ))}
          </ol>
          <div className="c-rail-foot">
            {role === "ADMIN" ? <Link href="/admin/template-sets">Template admin</Link> : null}
            <Link href="/dashboard">All albums</Link>
          </div>
        </aside>
      )}
      <div className="c-main">
        <header className="c-top">
          {idx >= 0 ? (
            <span className="c-crumb">
              Step {idx + 1} of {FLOW.length}
              <b>{FLOW[idx].label}</b>
            </span>
          ) : <span className="c-crumb"><b>Albums</b></span>}
          <span className="sp" />
          {initials ? (
            <button className="c-avatar" type="button" aria-label="Account" onClick={() => router.push("/login")}>{initials}</button>
          ) : null}
        </header>
        <main className="c-page" id="studio-page" tabIndex={-1}>
          <div className="c-head">
            <Headline text={headline} />
            {lede ? <p className="c-lede">{lede}</p> : null}
          </div>
          {children}
        </main>
        {!bare && idx >= 0 && (
          <footer className="c-foot">
            {prev ? (
              <a className="c-btn ghost" href={hrefFor(prev.id, albumId)}>← {prev.label}</a>
            ) : <span />}
            <span className="meta">{meta || ""}</span>
            {next ? (
              <button className="c-btn solid" type="button" disabled={nextDisabled || busy} onClick={() => void handleNext()}>
                {busy ? "Saving…" : nextLabel || `Continue to ${next.label}`}
              </button>
            ) : onNext ? (
              <button className="c-btn solid" type="button" disabled={nextDisabled || busy} onClick={() => void handleNext()}>
                {busy ? "Working…" : nextLabel || "Finish"}
              </button>
            ) : <span />}
          </footer>
        )}
      </div>
    </div>
  );
}

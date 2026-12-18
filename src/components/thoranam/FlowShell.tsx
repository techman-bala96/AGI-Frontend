"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getAlbum, me } from "@/lib/api";
import { FLOW, hrefFor, stepIndex, type StepId } from "@/lib/flow";
import { Lockup } from "./Mark";
import { AccountMenu } from "./AccountMenu";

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
      me().then((u) => setRole(u.role || "")).catch(() => setRole(""));
    }
    if (albumId) {
      getAlbum(Number(albumId))
        .then((a) => setAlbumTitle(a.title || ""))
        .catch(() => setAlbumTitle(""));
    }
  }, [albumId, bare, router]);

  useEffect(() => {
    const list = document.querySelector<HTMLElement>(".c-steps");
    const on = list?.querySelector<HTMLElement>("a.on");
    if (list && on && list.scrollWidth > list.clientWidth) list.scrollTo({ left: Math.max(0, on.offsetLeft - 16), behavior: "smooth" });
  }, [idx]);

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
          <ol className="c-steps" aria-label="Album steps" style={{ ["--idx" as string]: Math.max(0, idx), ["--ind" as string]: idx >= 0 ? 1 : 0 } as React.CSSProperties}>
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
            <Link href="/video-studio">Video Studio</Link>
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
          <Link href="/video-studio" className="c-btn sm" style={{ marginRight: 6 }}>Video Studio</Link>
          <AccountMenu />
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
              <a className="c-btn ghost" href={hrefFor(prev.id, albumId)}>← <span className="lbl-long">{prev.label}</span><span className="lbl-short">Back</span></a>
            ) : <span />}
            <span className="meta">{meta || ""}</span>
            {next ? (
              <button className="c-btn solid" type="button" disabled={nextDisabled || busy} onClick={() => void handleNext()}>
                {busy ? "Saving…" : nextLabel || <><span className="lbl-long">Continue to {next.label}</span><span className="lbl-short">{next.label} →</span></>}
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

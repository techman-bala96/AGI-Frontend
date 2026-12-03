"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getAlbum, me } from "@/lib/api";
import { FLOW, hrefFor, stepIndex, type StepId } from "@/lib/flow";
import { Lockup } from "./Mark";

function go(router: ReturnType<typeof useRouter>, href: string) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const run = () => router.push(href);
  const vt = (document as Document & { startViewTransition?: (cb: () => void) => void }).startViewTransition;
  if (reduced || !vt) {
    run();
    return;
  }
  vt.call(document, run);
}

export function Headline({ text }: { text: string }) {
  const words = text.split(" ");
  return (
    <h1 className="h">
      {words.map((word, i) => {
        const italic = /^\*(.+)\*$/.test(word);
        const clean = word.replace(/\*/g, "");
        return (
          <span className="kw" key={`${clean}-${i}`}>
            <span style={{ ["--i" as string]: i }}>{italic ? <i>{clean}</i> : clean}</span>
          </span>
        );
      })}
    </h1>
  );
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
  kicker: string;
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
  const pathname = usePathname();
  const idx = stepIndex(step);
  const prev = idx > 0 ? FLOW[idx - 1] : null;
  const next = idx < FLOW.length - 1 ? FLOW[idx + 1] : null;
  const [eventTitle, setEventTitle] = useState("No event yet");
  const [eventMeta, setEventMeta] = useState("Pick an event to begin");
  const [initials, setInitials] = useState("•");
  const [role, setRole] = useState("");
  const [busy, setBusy] = useState(false);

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
          setInitials((parts[0]?.[0] || "A").toUpperCase() + (parts[1]?.[0] || "").toUpperCase());
          setRole(u.role || "");
        })
        .catch(() => setInitials("•"));
    }
    if (albumId) {
      getAlbum(Number(albumId))
        .then((a) => {
          setEventTitle(a.title || "Untitled");
          const ori = String(a.orientation || "").toLowerCase();
          const size = a.album_size ? String(a.album_size).replace("x", "×") : "size open";
          setEventMeta(`${ori ? ori[0].toUpperCase() + ori.slice(1) : "Event"} · ${size}`);
        })
        .catch(() => {
          setEventTitle("Event");
          setEventMeta("Could not load this album");
        });
    }
  }, [albumId, bare, router]);

  useEffect(() => {
    const page = document.getElementById("studio-page");
    if (!page) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduced) {
      page.classList.remove("enter");
      void page.offsetWidth;
      page.classList.add("enter");
    }
    const nodes = page.querySelectorAll<HTMLElement>(".rv");
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    nodes.forEach((el, i) => {
      el.style.setProperty("--d", String(Math.min(i, 14)));
      io.observe(el);
    });
    const hover = window.matchMedia("(hover:hover)").matches && !reduced;
    const cleanups: Array<() => void> = [];
    if (hover) {
      page.querySelectorAll<HTMLElement>(".tilt").forEach((el) => {
        const move = (e: PointerEvent) => {
          const r = el.getBoundingClientRect();
          const x = (e.clientX - r.left) / r.width;
          const y = (e.clientY - r.top) / r.height;
          el.style.transform = `perspective(900px) rotateY(${(x - 0.5) * 6}deg) rotateX(${(0.5 - y) * 6}deg) translateY(-3px)`;
          el.style.setProperty("--mx", `${x * 100}%`);
          el.style.setProperty("--my", `${y * 100}%`);
        };
        const leave = () => {
          el.style.transform = "";
        };
        el.addEventListener("pointermove", move);
        el.addEventListener("pointerleave", leave);
        cleanups.push(() => {
          el.removeEventListener("pointermove", move);
          el.removeEventListener("pointerleave", leave);
        });
      });
      page.querySelectorAll<HTMLElement>(".btn.primary,.btn.warm").forEach((b) => {
        const move = (e: PointerEvent) => {
          const r = b.getBoundingClientRect();
          b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.12}px, ${(e.clientY - r.top - r.height / 2) * 0.2}px)`;
        };
        const leave = () => {
          b.style.transform = "";
        };
        b.addEventListener("pointermove", move);
        b.addEventListener("pointerleave", leave);
        cleanups.push(() => {
          b.removeEventListener("pointermove", move);
          b.removeEventListener("pointerleave", leave);
        });
      });
    }
    let x0 = 0;
    let y0 = 0;
    const start = (e: TouchEvent) => {
      x0 = e.touches[0]?.clientX || 0;
      y0 = e.touches[0]?.clientY || 0;
    };
    const end = (e: TouchEvent) => {
      if (!window.matchMedia("(max-width: 1100px)").matches || bare) return;
      const dx = (e.changedTouches[0]?.clientX || 0) - x0;
      const dy = (e.changedTouches[0]?.clientY || 0) - y0;
      if (Math.abs(dx) < 72 || Math.abs(dy) > 50) return;
      if (dx < 0 && next) go(router, hrefFor(next.id, albumId));
      if (dx > 0 && prev) go(router, hrefFor(prev.id, albumId));
    };
    page.addEventListener("touchstart", start, { passive: true });
    page.addEventListener("touchend", end);
    const on = document.querySelector(".thread a.on");
    on?.scrollIntoView({ inline: "center", block: "nearest" });
    return () => {
      io.disconnect();
      cleanups.forEach((fn) => fn());
      page.removeEventListener("touchstart", start);
      page.removeEventListener("touchend", end);
    };
  }, [pathname, albumId, bare, next, prev, router]);

  async function handleNext() {
    if (nextDisabled || busy) return;
    setBusy(true);
    try {
      if (onNext) await onNext();
      else if (next) go(router, hrefFor(next.id, albumId));
    } finally {
      setBusy(false);
    }
  }

  const prog = ((idx + 1) / FLOW.length).toFixed(3);
  let group = "";

  return (
    <div className="app">
      {!bare && (
        <aside className="rail">
          <Lockup />
          <div className="evcard">
            <div className="mark" style={{ width: 44, height: 44 }}>
              <span className="avatar" style={{ width: 44, height: 44 }}>{initials.slice(0, 1)}</span>
            </div>
            <div>
              <b>{eventTitle}</b>
              <span>{eventMeta}</span>
            </div>
          </div>
          <ul className="steps">
            {FLOW.flatMap((s, i) => {
              const items: React.ReactNode[] = [];
              if (s.group !== group) {
                group = s.group;
                items.push(<li className="grp" key={`g-${s.group}`}>{s.group}</li>);
              }
              const cls = i === idx ? "on" : i < idx ? "done" : "";
              items.push(
                <li key={s.id}>
                  <a className={cls} href={hrefFor(s.id, albumId)}>
                    <span className="n">{i < idx ? "✓" : String(i + 1).padStart(2, "0")}</span>
                    {s.label}
                  </a>
                </li>
              );
              return items;
            })}
          </ul>
        </aside>
      )}
      <div className="main">
        <header className="topbar">
          <Lockup />
          {!bare && (
            <div className="crumb">
              <small>
                Step {String(idx + 1).padStart(2, "0")} / {String(FLOW.length).padStart(2, "0")}
                {eventTitle !== "No event yet" ? ` · ${eventTitle}` : ""}
              </small>
              <b>{FLOW[idx]?.label}</b>
            </div>
          )}
          <span className="tb-sp" />
          {role === "ADMIN" ? <Link className="btn" href="/admin/template-sets" style={{ height: 38 }}>Template sets</Link> : null}
          <button className="icbtn" type="button" aria-label="Account" onClick={() => router.push("/login")} title="Account">
            <span className="avatar" style={{ width: 38, height: 38 }}>{initials}</span>
          </button>
        </header>
        {!bare && (
          <div className="toran" style={{ ["--prog" as string]: prog }} aria-hidden="true">
            <span className="leafs"><i /><i /><i /></span>
          </div>
        )}
        {!bare && (
          <nav className="thread" aria-label="Flow steps">
            {FLOW.map((s, i) => (
              <a key={s.id} className={i === idx ? "on" : i < idx ? "done" : ""} href={hrefFor(s.id, albumId)}>
                <span className="n">{i < idx ? "✓" : String(i + 1).padStart(2, "0")}</span>
                {s.label}
              </a>
            ))}
          </nav>
        )}
        <main className="page" id="studio-page" tabIndex={-1}>
          <div className="ph">
            <div>
              <div className="kicker">{kicker}</div>
              <Headline text={headline} />
              {lede ? <p className="lede">{lede}</p> : null}
            </div>
          </div>
          {children}
        </main>
        {!bare && (
          <footer className="stepbar">
            {prev ? (
              <a className="btn back" href={hrefFor(prev.id, albumId)} aria-label="Back">
                <span aria-hidden>←</span>
                <em style={{ fontStyle: "normal" }}>{prev.label}</em>
              </a>
            ) : <span />}
            <span className="meta">{meta || (idx < 9 ? "Album" : "Video & delivery")}</span>
            {next ? (
              <button className="btn primary" type="button" disabled={nextDisabled || busy} onClick={() => void handleNext()}>
                <span>{busy ? "Saving…" : nextLabel || `Next: ${next.label}`}</span>
                <span aria-hidden>→</span>
              </button>
            ) : (
              <a className="btn warm" href="/dashboard"><span>Back to studio</span></a>
            )}
          </footer>
        )}
      </div>
    </div>
  );
}

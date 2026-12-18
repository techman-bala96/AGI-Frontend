"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { getAccess, logout, sendClientEvents, type ClientEventInput } from "@/lib/api";
import { deviceFingerprint } from "@/lib/device";

/*
 * Test-host shell (only when built with NEXT_PUBLIC_SECURE_HOST=1):
 * tiled per-user watermark, image/canvas save guards, page-view and in-app
 * event tracking, session-ended handling and a small confidentiality bar.
 * Screenshots and phone cameras cannot be prevented; the watermark makes any
 * copy traceable to the account that made it.
 */

const ENABLED = process.env.NEXT_PUBLIC_SECURE_HOST === "1";
const TOKEN_KEY = "album_builder_token";
const OPEN = ["/login", "/restricted"];

function todayIst(): string {
  return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric" }).format(new Date());
}

function watermarkUrl(text: string): string {
  const safe = text.replace(/[<>&"']/g, "");
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='420' height='240'><text x='20' y='150' transform='rotate(-24 210 120)' fill='rgba(150,140,130,0.16)' font-family='system-ui,sans-serif' font-size='15'>${safe}</text></svg>`;
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
}

let fetchPatched = false;

function patchFetch(onDenied: (status: number, detail: string) => void) {
  if (fetchPatched || typeof window === "undefined") return;
  fetchPatched = true;
  const original = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const sameOriginApi = url.startsWith("/api/") || url.startsWith(`${window.location.origin}/api/`);
    if (sameOriginApi) {
      const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
      if (!headers.has("X-Client-Fp")) headers.set("X-Client-Fp", deviceFingerprint());
      init = { ...init, headers, credentials: "same-origin" };
    }
    const res = await original(input, init);
    if (sameOriginApi && (res.status === 401 || res.status === 403) && !url.includes("/auth/login")) {
      try {
        const body = await res.clone().json();
        const detail = String(body?.detail || "");
        if (res.status === 403 && detail === "Access restricted") onDenied(403, detail);
        if (res.status === 401 && /^(Session ended|Sign-in required)/.test(detail)) onDenied(401, detail);
      } catch {
        /* not JSON */
      }
    }
    return res;
  };
}

export default function SecureShell() {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const [email, setEmail] = useState<string>("");
  const [admin, setAdmin] = useState(false);
  const queue = useRef<ClientEventInput[]>([]);
  const pageStart = useRef<{ path: string; t: number; hiddenMs: number; hiddenAt: number | null } | null>(null);

  const track = (event: string, detail?: Record<string, unknown>, extra?: Partial<ClientEventInput>) => {
    if (!ENABLED || !localStorage.getItem(TOKEN_KEY)) return;
    queue.current.push({ event, path: window.location.pathname, detail, ...extra });
    if (queue.current.length >= 20) flush();
  };
  const flush = () => {
    const batch = queue.current.splice(0, queue.current.length);
    if (batch.length) sendClientEvents(batch);
  };

  // Session and access
  useEffect(() => {
    if (!ENABLED) return;
    patchFetch((status, detail) => {
      localStorage.removeItem(TOKEN_KEY);
      if (status === 403) router.replace("/restricted");
      else router.replace(`/login?ended=${encodeURIComponent(detail)}`);
    });
  }, [router]);

  useEffect(() => {
    if (!ENABLED) return;
    if (!localStorage.getItem(TOKEN_KEY)) {
      setEmail("");
      setAdmin(false);
      if (!OPEN.some((p) => pathname === p || pathname.startsWith(p + "/"))) router.replace("/login");
      return;
    }
    getAccess()
      .then((a) => {
        setEmail(a.email);
        setAdmin(a.activity_admin);
      })
      .catch(() => undefined);
  }, [pathname, router]);

  // Page views and time on page
  useEffect(() => {
    if (!ENABLED) return;
    const leave = () => {
      const p = pageStart.current;
      if (!p) return;
      const hidden = p.hiddenMs + (p.hiddenAt ? Date.now() - p.hiddenAt : 0);
      track("page-leave", { visible_ms: Math.max(0, Date.now() - p.t - hidden), total_ms: Date.now() - p.t }, { path: p.path, duration_ms: Math.max(0, Date.now() - p.t - hidden) });
    };
    leave();
    pageStart.current = { path: pathname, t: Date.now(), hiddenMs: 0, hiddenAt: null };
    track("page-view", undefined, { referrer: document.referrer || null });
    flush();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  // In-app events and guards
  useEffect(() => {
    if (!ENABLED) return;
    const isField = (t: EventTarget | null) => t instanceof HTMLElement && !!t.closest("input, textarea, [contenteditable='true']");
    const isMedia = (t: EventTarget | null) => t instanceof HTMLElement && !!t.closest("img, canvas, video, svg, picture, [data-protect]");

    const onContext = (e: MouseEvent) => {
      if (isField(e.target)) return;
      e.preventDefault();
      track("right-click", { on: (e.target as HTMLElement)?.tagName?.toLowerCase() });
    };
    const onDrag = (e: DragEvent) => {
      if (isMedia(e.target)) {
        e.preventDefault();
        track("drag-blocked", { on: (e.target as HTMLElement)?.tagName?.toLowerCase() });
      }
    };
    const onCopy = (e: ClipboardEvent) => {
      const len = String(window.getSelection() || "").length;
      track(e.type === "cut" ? "cut" : "copy", { chars: len, in_field: isField(e.target) });
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      if (mod && k === "s") {
        e.preventDefault();
        track("save-shortcut");
      } else if (mod && k === "p") {
        track("print", { via: "shortcut" });
      } else if (k === "f12" || (mod && e.shiftKey && ["i", "j", "c"].includes(k)) || (e.metaKey && e.altKey && ["i", "j", "c"].includes(k)) || (mod && k === "u")) {
        e.preventDefault();
        track("devtools-open", { via: "shortcut", key: e.key });
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === "PrintScreen" || e.code === "PrintScreen") {
        track("printscreen-key");
        try {
          void navigator.clipboard?.writeText("Confidential test build").catch(() => undefined);
        } catch {
          /* best effort */
        }
      }
    };
    const onPrint = () => track("print", { via: "beforeprint" });
    const onVisibility = () => {
      const p = pageStart.current;
      if (document.visibilityState === "hidden") {
        if (p) p.hiddenAt = Date.now();
        track("tab-hidden");
        flush();
      } else {
        if (p && p.hiddenAt) {
          p.hiddenMs += Date.now() - p.hiddenAt;
          p.hiddenAt = null;
        }
        track("tab-visible");
      }
    };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement)?.closest?.("a") as HTMLAnchorElement | null;
      if (a && (a.hasAttribute("download") || a.href.startsWith("blob:"))) track("download", { name: a.getAttribute("download") || "", href: a.href.startsWith("blob:") ? "blob" : a.pathname });
    };
    const onHide = () => {
      const p = pageStart.current;
      if (p) {
        const hidden = p.hiddenMs + (p.hiddenAt ? Date.now() - p.hiddenAt : 0);
        track("page-leave", { visible_ms: Date.now() - p.t - hidden, total_ms: Date.now() - p.t, reason: "pagehide" }, { path: p.path, duration_ms: Date.now() - p.t - hidden });
        pageStart.current = null;
      }
      flush();
    };
    // DevTools: best-effort size heuristic (docked panels change the inner size).
    let devOpen = false;
    const devTimer = window.setInterval(() => {
      const open = window.outerWidth - window.innerWidth > 200 || window.outerHeight - window.innerHeight > 220;
      if (open && !devOpen) track("devtools-open", { via: "size-heuristic", outer: `${window.outerWidth}x${window.outerHeight}`, inner: `${window.innerWidth}x${window.innerHeight}` });
      devOpen = open;
    }, 2500);
    const flushTimer = window.setInterval(flush, 4000);

    document.addEventListener("contextmenu", onContext);
    document.addEventListener("dragstart", onDrag);
    document.addEventListener("copy", onCopy);
    document.addEventListener("cut", onCopy);
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("keyup", onKeyUp);
    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("click", onClick, true);
    window.addEventListener("beforeprint", onPrint);
    window.addEventListener("pagehide", onHide);
    return () => {
      window.clearInterval(devTimer);
      window.clearInterval(flushTimer);
      document.removeEventListener("contextmenu", onContext);
      document.removeEventListener("dragstart", onDrag);
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("cut", onCopy);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("keyup", onKeyUp);
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("beforeprint", onPrint);
      window.removeEventListener("pagehide", onHide);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!ENABLED) return null;
  const mark = email ? `${email} · ${todayIst()} · Confidential` : `Confidential test build · ${todayIst()}`;

  return (
    <>
      <div className="secure-watermark" aria-hidden="true" style={{ backgroundImage: watermarkUrl(mark) }} />
      <div className="secure-print-block" aria-hidden="true">Printing is disabled for this confidential test build.</div>
      {email ? (
        <div className="secure-bar" role="note">
          <span className="secure-dot" />
          <span className="secure-text">Confidential test build · {email}</span>
          {admin ? <Link href="/admin/activity">Activity</Link> : null}
          <button
            type="button"
            onClick={() => {
              flush();
              void logout().finally(() => router.replace("/login"));
            }}
          >
            Sign out
          </button>
        </div>
      ) : null}
    </>
  );
}

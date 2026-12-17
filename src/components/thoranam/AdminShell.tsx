"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { me } from "@/lib/api";
import { Lockup } from "./Mark";
import { AccountMenu } from "./AccountMenu";

/** Admin template setup, in order: event & categories, upload PSDs, verify slots, ready. */
export const ADMIN_STEPS = ["Event & categories", "Upload plain PSDs", "Verify slot info", "Template set ready"];

export function AdminShell({
  kicker,
  title,
  lede,
  step,
  children,
}: {
  kicker?: string;
  title: string;
  lede?: string;
  /** 0-based index into ADMIN_STEPS, when the page is part of the setup flow. */
  step?: number;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [gate, setGate] = useState<"loading" | "ok" | "denied">("loading");
  void kicker;

  useEffect(() => {
    const token = localStorage.getItem("album_builder_token");
    if (!token) {
      router.replace("/login");
      return;
    }
    me()
      .then((user) => setGate(user.role === "ADMIN" ? "ok" : "denied"))
      .catch(() => router.replace("/login"));
  }, [router]);

  const nav = [
    { href: "/admin/template-sets", label: "Template sets" },
    { href: "/admin/template-sets/new", label: "New template set" },
    { href: "/dashboard", label: "Albums" },
  ];

  return (
    <div className="c-app admin">
      <div className="c-main">
        <header className="c-top admin">
          <Lockup href="/admin/template-sets" />
          <nav className="c-nav" aria-label="Admin">
            {nav.map((n) => (
              <Link key={n.href} href={n.href} className={pathname === n.href ? "on" : ""}>{n.label}</Link>
            ))}
          </nav>
          <span className="sp" />
          <span className="c-badge">Admin</span>
          <AccountMenu />
        </header>
        <main className="c-page" id="studio-page">
          {gate === "loading" ? <p className="c-muted">Loading…</p> : null}
          {gate === "denied" ? <div className="c-note" data-testid="admin-denied">This area is for admins only.</div> : null}
          {gate === "ok" ? (
            <>
              {step != null ? (
                <ol className="c-hsteps" aria-label="Template setup">
                  {ADMIN_STEPS.map((label, i) => (
                    <li key={label} className={i === step ? "on" : i < step ? "done" : ""}>
                      <span className="n">{i + 1}</span>
                      {label}
                    </li>
                  ))}
                </ol>
              ) : null}
              <div className="c-head">
                <h1 className="h">{title}</h1>
                {lede ? <p className="c-lede">{lede}</p> : null}
              </div>
              {children}
            </>
          ) : null}
        </main>
      </div>
    </div>
  );
}

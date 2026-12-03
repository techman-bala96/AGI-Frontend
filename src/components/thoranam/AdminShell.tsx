"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { me } from "@/lib/api";
import { Lockup } from "./Mark";

export function AdminShell({
  kicker,
  title,
  lede,
  children,
}: {
  kicker: string;
  title: string;
  lede?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [gate, setGate] = useState<"loading" | "ok" | "denied">("loading");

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

  return (
    <div className="app admin-app">
      <div className="main">
        <header className="topbar">
          <Lockup href="/admin/template-sets" />
          <nav className="admin-nav" aria-label="Template sets">
            <Link href="/admin/template-sets">Sets</Link>
            <Link href="/admin/template-sets/new">Upload</Link>
            <a href="/dashboard">Studio</a>
          </nav>
          <span className="tb-sp" />
        </header>
        <main className="page" id="studio-page">
          {gate === "loading" ? <p className="muted">Checking the admin role…</p> : null}
          {gate === "denied" ? (
            <div className="note" data-testid="admin-denied">
              This area is for an admin. Designers, clients, and event owners get 403 from the template-set API. Registration cannot create an admin.
            </div>
          ) : null}
          {gate === "ok" ? (
            <>
              <div className="ph">
                <div>
                  <div className="kicker">{kicker}</div>
                  <h1 className="h" style={{ fontSize: "clamp(32px, 4vw, 56px)" }}>{title}</h1>
                  {lede ? <p className="lede">{lede}</p> : null}
                </div>
              </div>
              {children}
            </>
          ) : null}
        </main>
      </div>
    </div>
  );
}

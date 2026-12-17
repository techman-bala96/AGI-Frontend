"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { logout, me } from "@/lib/api";

/** Account button with a small menu: albums, template tools and sign out. */
export function AccountMenu() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [initials, setInitials] = useState("");
  const [admin, setAdmin] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!localStorage.getItem("album_builder_token")) return;
    me()
      .then((u) => {
        const name = u.full_name || u.email || "";
        const parts = name.split(/\s+|@/).filter(Boolean);
        setInitials((parts[0]?.[0] || "").toUpperCase() + (parts[1]?.[0] || "").toUpperCase());
        setEmail(u.email || "");
        setAdmin(u.role === "ADMIN");
      })
      .catch(() => setInitials(""));
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);

  if (!initials) return null;
  return (
    <div ref={ref} style={{ position: "static" }}>
      <button className="c-avatar" type="button" aria-label="Account" aria-expanded={open} onClick={() => setOpen((v) => !v)} data-testid="account-button">{initials}</button>
      {open ? (
        <div className="c-menu" role="menu" data-testid="account-menu">
          <div className="who">{email}</div>
          <Link href="/dashboard" role="menuitem" onClick={() => setOpen(false)}>All albums</Link>
          <Link href="/template-editor" role="menuitem" onClick={() => setOpen(false)}>Create a template</Link>
          {admin ? <Link href="/admin/template-sets" role="menuitem" onClick={() => setOpen(false)}>Template admin</Link> : null}
          <button type="button" role="menuitem" data-testid="sign-out" onClick={() => { setOpen(false); void logout().finally(() => router.replace("/login")); }}>Sign out</button>
        </div>
      ) : null}
    </div>
  );
}

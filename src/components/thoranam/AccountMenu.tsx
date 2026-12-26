"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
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
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ top: number; left: number; width: number } | null>(null);


  // Place the menu in a body portal, fixed under the avatar and kept inside the viewport.
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const b = btnRef.current?.getBoundingClientRect();
      if (!b) return;
      const vw = document.documentElement.clientWidth;
      const width = Math.min(260, vw - 24);
      const left = Math.max(12, Math.min(b.right - width, vw - width - 12));
      setPos({ top: Math.round(b.bottom + 8), left: Math.round(left), width });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => { window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [open]);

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
    const close = (e: MouseEvent) => { const t = e.target as Node; if (ref.current && !ref.current.contains(t) && !(menuRef.current && menuRef.current.contains(t))) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);

  if (!initials) return null;
  return (
    <div ref={ref} className="c-account">
      <button ref={btnRef} className="c-avatar" type="button" aria-label="Account" aria-expanded={open} onClick={() => setOpen((v) => !v)} data-testid="account-button">{initials}</button>
      {open && pos ? createPortal(
        <div ref={menuRef} className="c-menu" role="menu" data-testid="account-menu" style={{ position: "fixed", top: pos.top, left: pos.left, right: "auto", width: pos.width, minWidth: 0 }}>
          <div className="who">{email}</div>
          <Link href="/dashboard" role="menuitem" onClick={() => setOpen(false)}>All albums</Link>
          <Link href="/template-editor" role="menuitem" onClick={() => setOpen(false)}>Create a template</Link>
          {admin ? <Link href="/admin/template-sets" role="menuitem" onClick={() => setOpen(false)}>Template admin</Link> : null}
          <button type="button" role="menuitem" data-testid="sign-out" onClick={() => { setOpen(false); void logout().finally(() => router.replace("/login")); }}>Sign out</button>
        </div>,
        document.body
      ) : null}
    </div>
  );
}

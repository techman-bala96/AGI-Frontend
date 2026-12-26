"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Lockup } from "./Mark";
import { AccountMenu } from "./AccountMenu";

/** Segmented Photo Album / Video Studio swap switcher. */
export function ModeSwitch() {
  const pathname = usePathname() || "";
  const video = pathname.startsWith("/video-studio");
  return (
    <nav className="app-switch" aria-label="Switch between Photo Album and Video Studio" data-testid="mode-switch">
      <Link href="/dashboard" className={video ? "" : "on"} aria-current={video ? undefined : "page"}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3" /><circle cx="9" cy="10" r="1.6" /><path d="M4 17l5-4.5 3.5 3 3-2.5L20 17" /></svg>
        <span>Photo Album</span>
      </Link>
      <Link href="/video-studio" className={video ? "on" : ""} aria-current={video ? "page" : undefined}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="13" height="14" rx="3" /><path d="M16 10l5-3v10l-5-3z" /></svg>
        <span>Video Studio</span>
      </Link>
    </nav>
  );
}

/** Top app header: logo left, Photo Album / Video Studio switcher, profile (BM) right. */
export function AppHeader({ home = "/dashboard", showSwitch = true }: { home?: string; showSwitch?: boolean }) {
  return (
    <header className="app-header" data-testid="app-header">
      <div className="app-header-row">
        <Lockup href={home} />
        <span className="sp" />
        {showSwitch ? <div className="app-switch-desk"><ModeSwitch /></div> : null}
        <AccountMenu />
      </div>
      {showSwitch ? <div className="app-switch-mob"><ModeSwitch /></div> : null}
    </header>
  );
}

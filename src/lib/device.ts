/** Browser details for the sign-in session and the activity log. */

export function deviceInfo() {
  if (typeof window === "undefined") return { screen: "", timezone: "", language: "" };
  return {
    screen: `${window.screen.width}x${window.screen.height}@${window.devicePixelRatio || 1}`,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "",
    language: navigator.language || "",
  };
}

let cachedFp: string | null = null;

/** Stable per-browser fingerprint (not secret; binds a session to the device it started on). */
export function deviceFingerprint(): string {
  if (cachedFp) return cachedFp;
  if (typeof window === "undefined") return "";
  const nav = navigator as Navigator & { deviceMemory?: number };
  const parts = [
    nav.userAgent,
    nav.platform,
    nav.language,
    String(nav.hardwareConcurrency || ""),
    String(nav.deviceMemory || ""),
    `${window.screen.width}x${window.screen.height}x${window.screen.colorDepth}`,
    Intl.DateTimeFormat().resolvedOptions().timeZone || "",
  ].join("|");
  let h1 = 0x811c9dc5;
  let h2 = 0x1234567;
  for (let i = 0; i < parts.length; i++) {
    const c = parts.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
    h2 = Math.imul(h2 ^ c, 2246822519) >>> 0;
  }
  cachedFp = h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
  return cachedFp;
}

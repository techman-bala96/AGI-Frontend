import { NextRequest, NextResponse } from "next/server";

/*
 * Edge guard for the secure test host (runs before every page, asset and API call):
 *  1. turns away crawlers, AI fetchers and scripted clients with a neutral 403 and logs them;
 *  2. logs every page visit (signed in or not) to the activity log;
 *  3. sends visitors without a session to the sign-in page and keeps page code
 *     for signed-in screens away from them.
 * Active only when EDGE_SHARED_SECRET is set (the test host); a no-op in local development.
 */

const SECRET = process.env.EDGE_SHARED_SECRET || "";
const BACKEND = process.env.BACKEND_INTERNAL_URL || "http://127.0.0.1:8001";
const COOKIE = "agi_session";

const AUTOMATED = [
  "gptbot", "chatgpt-user", "oai-searchbot", "claudebot", "claude-user", "claude-web", "anthropic-ai",
  "perplexitybot", "perplexity-user", "google-extended", "googleother", "bytespider", "ccbot", "amazonbot",
  "applebot-extended", "meta-externalagent", "meta-externalfetcher", "facebookbot", "cohere-ai",
  "cohere-training", "youbot", "diffbot", "imagesiftbot", "omgili", "timpibot", "ai2bot", "petalbot", "scrapy",
  "headlesschrome", "phantomjs", "puppeteer", "playwright", "selenium", "curl/", "wget/", "python-requests",
  "python-urllib", "aiohttp", "httpx", "go-http-client", "okhttp", "java/", "libwww-perl", "node-fetch",
  "axios/", "postmanruntime", "insomnia",
];

// Pages a visitor may open without a session.
const OPEN_PAGES = ["/login", "/restricted"];
// Page bundles a visitor without a session may download (sign-in and shared shell only).
const OPEN_CHUNKS = ["/_next/static/chunks/app/login/", "/_next/static/chunks/app/restricted/", "/_next/static/chunks/app/layout", "/_next/static/chunks/app/_not-found", "/_next/static/chunks/app/page", "/_next/static/chunks/app/_global-error", "/_next/static/chunks/app/global-error", "/_next/static/chunks/app/not-found"];

function automated(ua: string): string | null {
  const low = ua.toLowerCase().trim();
  if (!low) return "empty-user-agent";
  for (const m of AUTOMATED) if (low.includes(m)) return m.replace(/\/$/, "");
  if (/\b(bot|crawler|spider|scraper)\b/.test(low)) return "generic-bot";
  return null;
}

function clientIp(req: NextRequest): string {
  return req.headers.get("cf-connecting-ip") || (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "";
}

function report(req: NextRequest, body: Record<string, unknown>) {
  // Fire and forget: logging must never slow or break the page.
  void fetch(`${BACKEND}/api/v1/activity/edge`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-edge-secret": SECRET, "user-agent": "edge-log" },
    body: JSON.stringify({
      path: req.nextUrl.pathname + (req.nextUrl.search || ""),
      method: req.method,
      ip: clientIp(req),
      user_agent: req.headers.get("user-agent") || "",
      referrer: req.headers.get("referer") || null,
      country: req.headers.get("cf-ipcountry") || null,
      ...body,
    }),
  }).catch(() => undefined);
}

const RESTRICTED_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Access restricted</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#14110F;color:#F4EDE4;font:16px/1.5 system-ui,sans-serif}main{max-width:420px;padding:32px;text-align:center}h1{font-weight:500;font-size:28px;margin:0 0 8px}p{opacity:.7;margin:0}</style></head><body><main><h1>Access restricted</h1><p>This page is not available.</p></main></body></html>`;

export function proxy(req: NextRequest) {
  if (!SECRET) return NextResponse.next();
  const { pathname } = req.nextUrl;
  if (pathname === "/robots.txt" || pathname === "/ai.txt") return NextResponse.next();

  const ua = req.headers.get("user-agent") || "";
  const matched = automated(ua);
  if (matched) {
    report(req, { kind: "bot", matched });
    return new NextResponse(RESTRICTED_HTML, {
      status: 403,
      headers: { "content-type": "text/html; charset=utf-8", "x-robots-tag": "noindex, nofollow", "cache-control": "no-store" },
    });
  }

  if (pathname.startsWith("/api/")) return NextResponse.next();

  const token = req.cookies.get(COOKIE)?.value || "";
  const isAsset = pathname.startsWith("/_next/") || /\.[a-z0-9]{2,5}$/i.test(pathname);
  if (!isAsset && req.method === "GET") {
    report(req, { kind: "visit", token: token || null });
  }
  if (!token) {
    if (pathname.startsWith("/_next/static/chunks/app/") && !OPEN_CHUNKS.some((p) => pathname.startsWith(p))) {
      return new NextResponse("Not Found", { status: 404, headers: { "cache-control": "no-store" } });
    }
    if (!isAsset && !OPEN_PAGES.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
      const url = req.nextUrl.clone();
      url.pathname = "/login";
      url.search = "";
      return NextResponse.redirect(url);
    }
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/image|favicon.ico).*)"],
};

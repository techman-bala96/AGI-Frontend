import { NextRequest } from "next/server";

/*
 * Runtime proxy for /api/v1/* -> the backend service.
 * next.config rewrites are fixed at build time, so on a hosted deployment the backend
 * address (BACKEND_INTERNAL_URL, read here on every request) can be set or changed at runtime.
 * The browser only talks to this origin, so there are no cross-origin calls.
 */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const HOP_BY_HOP = ["connection", "keep-alive", "transfer-encoding", "upgrade", "host", "content-length", "accept-encoding", "expect"];

function backendBase(): string {
  return (process.env.BACKEND_INTERNAL_URL || "http://127.0.0.1:8001").replace(/\/+$/, "");
}

async function proxy(req: NextRequest): Promise<Response> {
  const target = `${backendBase()}${req.nextUrl.pathname}${req.nextUrl.search}`;
  const headers = new Headers(req.headers);
  for (const h of HOP_BY_HOP) headers.delete(h);
  const fwdHost = req.headers.get("x-forwarded-host") || req.headers.get("host");
  if (fwdHost) headers.set("x-forwarded-host", fwdHost);
  if (!headers.get("x-forwarded-proto")) headers.set("x-forwarded-proto", req.nextUrl.protocol.replace(":", ""));

  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  const init: RequestInit & { duplex?: "half" } = {
    method: req.method,
    headers,
    redirect: "manual",
    cache: "no-store",
  };
  if (hasBody && req.body) {
    init.body = req.body;
    init.duplex = "half";
  }

  let upstream: Response;
  try {
    upstream = await fetch(target, init);
  } catch {
    return Response.json({ detail: "The service is temporarily unavailable." }, { status: 502 });
  }

  const out = new Headers();
  upstream.headers.forEach((value, key) => {
    const k = key.toLowerCase();
    if (k === "set-cookie" || k === "content-encoding" || k === "content-length" || k === "transfer-encoding" || k === "connection") return;
    out.append(key, value);
  });
  const cookies = typeof upstream.headers.getSetCookie === "function" ? upstream.headers.getSetCookie() : [];
  for (const c of cookies) out.append("set-cookie", c);

  return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers: out });
}

export {
  proxy as GET,
  proxy as POST,
  proxy as PUT,
  proxy as PATCH,
  proxy as DELETE,
  proxy as HEAD,
  proxy as OPTIONS,
};

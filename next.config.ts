import type { NextConfig } from "next";

// The API is served from the same origin under /api/v1 and proxied to the
// backend inside the host, so the backend and template service are never public.
const BACKEND = process.env.BACKEND_INTERNAL_URL || "http://127.0.0.1:8001";

const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  devIndicators: false,
  // Self-contained server bundle for hosts without node_modules (NEXT_OUTPUT=standalone).
  ...(process.env.NEXT_OUTPUT === "standalone" ? { output: "standalone" as const } : {}),
    // Plain PSD sets are large (200–400 MB per sheet): let them through the proxy and give slot detection time.
  experimental: { proxyTimeout: 900000, proxyClientMaxBodySize: "2gb" },
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  generateEtags: false,
  // The API has routes that end in "/" (FastAPI); keep the path exactly as sent.
  skipTrailingSlashRedirect: true,
  async redirects() {
    return [{ source: "/video", destination: "/video-studio", permanent: false }];
  },
  async rewrites() {
    return [
      // Keep a trailing "/" so the API does not answer with a redirect to its internal address.
      { source: "/api/v1/:path*/", destination: `${BACKEND}/api/v1/:path*/` },
      { source: "/api/v1/:path*", destination: `${BACKEND}/api/v1/:path*` },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive, nosnippet, noimageindex" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), display-capture=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Content-Security-Policy", value: CSP },
        ],
      },
    ];
  },
};

export default nextConfig;

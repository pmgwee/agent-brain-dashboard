import type { NextConfig } from "next";

/**
 * Security headers applied globally. The dashboard is a single-user, locally
 * served surface, but we keep the DuitSini-grade baseline hardening so the app
 * is safe to expose on a LAN without rework.
 */
const securityHeaders = () => [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: process.cwd(),
  async headers() {
    return [
      {
        // Next 16 (path-to-regexp v8) requires a named parameter for "all
        // routes"; the legacy `/((.*))` and bare `/*` are both rejected.
        source: "/:path*",
        headers: securityHeaders(),
      },
    ];
  },
};

export default nextConfig;

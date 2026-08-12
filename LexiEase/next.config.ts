import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: [
    "pdf-parse",
    "edge-tts-universal",
    "@andresaya/edge-tts",
    "node-edge-tts",
    "ws",
  ],
  async rewrites() {
    const rawBackend = process.env.BACKEND_URL || "http://localhost:8000";
    const backendUrl = rawBackend.startsWith("http")
      ? rawBackend
      : `https://${rawBackend}`;
    return [
      {
        source: "/api/v2/:path*",
        destination: `${backendUrl}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;

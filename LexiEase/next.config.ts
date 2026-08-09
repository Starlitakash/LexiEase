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
    return [
      {
        source: "/api/v2/:path*",
        destination: "http://localhost:8000/api/:path*",
      },
    ];
  },
};

export default nextConfig;

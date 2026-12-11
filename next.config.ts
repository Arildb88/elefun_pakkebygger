import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cross-origin isolation lets the CPU language model (wllama) use several processor cores (FR-15).
  // Only the consultant page gets it: elsewhere the shop shows product images from elefun.no,
  // which `require-corp` would block. Everything /assistent loads is same-origin, CORS or CORP-marked.
  async headers() {
    return [
      {
        source: "/assistent",
        headers: [
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
        ],
      },
    ];
  },
};

export default nextConfig;

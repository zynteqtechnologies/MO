import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  allowedDevOrigins: ["192.168.1.5", "localhost"],
  async rewrites() {
    return [
      { source: "/scan.html", destination: "/scan" },
      { source: "/admin.html", destination: "/admin" },
    ];
  },
};

export default nextConfig;

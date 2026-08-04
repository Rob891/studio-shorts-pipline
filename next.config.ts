import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.1.252"],
  serverExternalPackages: ["@remotion/bundler", "@remotion/renderer", "archiver", "unzipper"],
  turbopack: {
    root: process.cwd(),
  },
};

export default nextConfig;

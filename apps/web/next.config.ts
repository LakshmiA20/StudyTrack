import path from "node:path";
import { PHASE_PRODUCTION_BUILD, PHASE_PRODUCTION_SERVER } from "next/constants";
import type { NextConfig } from "next";

const nextConfig = (phase: string): NextConfig => ({
  transpilePackages: ["@studytrack/shared", "@studytrack/validation"],
  outputFileTracingRoot: path.join(__dirname, "../../"),
  distDir: process.env.VERCEL
    ? ".next"
    : phase === PHASE_PRODUCTION_BUILD || phase === PHASE_PRODUCTION_SERVER
      ? ".next-build"
      : ".next",
  experimental: {
    cpus: 1
  },
  webpack: (config) => {
    config.parallelism = 1;
    return config;
  }
});

export default nextConfig;


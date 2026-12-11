import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@studytrack/shared", "@studytrack/validation"],
  experimental: { cpus: 1 }
};

export default nextConfig;


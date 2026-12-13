import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@studytrack/shared", "@studytrack/validation"],
  outputFileTracingRoot: path.join(__dirname, "../../"),
  experimental: {
    cpus: 1
  }
};

export default nextConfig;


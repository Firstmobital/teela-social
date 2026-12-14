import type { NextConfig } from "next";

const config: NextConfig = {
  // postgres.js is a node-only driver; keep it out of the bundler.
  serverExternalPackages: ["postgres"],
  // this app lives in a subfolder of another repo for now: trace from here, not the parent
  outputFileTracingRoot: process.cwd(),
};

export default config;

import type { NextConfig } from "next";

const config: NextConfig = {
  // postgres.js is a node-only driver; keep it out of the bundler.
  serverExternalPackages: ["postgres"],
};

export default config;

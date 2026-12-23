/**
 * Run `build` or `dev` with `SKIP_ENV_VALIDATION` to skip env validation. This is especially useful
 * for Docker builds.
 */
import "./src/env.js";

/** @type {import("next").NextConfig} */
const config = {
  // Self-contained server bundle, deployed by .github/workflows/ci-cd.yml
  output: "standalone",
  outputFileTracingRoot: import.meta.dirname,
  // Read by src/instrumentation.ts at startup
  outputFileTracingIncludes: { "/*": ["./drizzle/**/*"] },
};

export default config;

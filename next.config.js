/**
 * Run `build` or `dev` with `SKIP_ENV_VALIDATION` to skip env validation. This is especially useful
 * for Docker builds.
 */
import "./src/env.js";

/**
 * Which app this build becomes: "live" with accounts or "nas" for a home
 * network without sign-in. Only the chosen folder in src/variants is part of
 * the build, as ~/variant. Pages can be limited too, e.g. page.live.tsx.
 */
const variant = process.env.VARIANT ?? "live";
if (variant !== "live" && variant !== "nas") {
  throw new Error(`Unknown VARIANT "${variant}"`);
}

/** @type {import("next").NextConfig} */
const config = {
  // Self-contained server bundle, deployed by .github/workflows/ci-cd.yml
  output: "standalone",
  outputFileTracingRoot: import.meta.dirname,
  pageExtensions: ["tsx", "ts", `${variant}.tsx`, `${variant}.ts`],
  typescript: {
    tsconfigPath: variant === "nas" ? "tsconfig.nas.json" : "tsconfig.json",
  },
  // Read by src/instrumentation.ts at startup
  outputFileTracingIncludes: {
    "/*": [
      "./drizzle/**/*",
      ...(variant === "nas" ? ["./src/variants/nas/drizzle/**/*"] : []),
    ],
  },
};

export default config;

import { type Config } from "drizzle-kit";

/** Tables that only the NAS version has */
export default {
  schema: "./src/variants/nas/schema.ts",
  out: "./src/variants/nas/drizzle",
  dialect: "postgresql",
} satisfies Config;

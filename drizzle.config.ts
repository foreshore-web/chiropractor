import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

config({ path: [".env.local", ".env"], quiet: true });

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  // Neon manages the neon_auth schema, so migrations only touch public.
  schemaFilter: ["public"],
  // Migrations need the direct connection, not the pooler.
  dbCredentials: { url: process.env.DATABASE_URL_UNPOOLED! },
});

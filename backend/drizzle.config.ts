import { defineConfig } from "drizzle-kit"

// drizzle-kit loads .env automatically; for .env.local (written by `neon env pull`) the npm scripts pass it via node --env-file.
const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL
if (!url) throw new Error("DATABASE_URL is not set. Run `neon env pull` to create .env.local.")

export default defineConfig({
    dialect: "postgresql",
    schema: "./db/schema.ts",
    out: "./drizzle",
    schemaFilter: ["dev"],
    dbCredentials: { url },
})

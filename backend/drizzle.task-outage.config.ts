import { execFileSync } from "node:child_process"
import { defineConfig } from "drizzle-kit"

// drizzle-kit config for the `main` schema on the Task/Outage branch (db/task-outage.ts).
// Uses TASK_OUTAGE_DATABASE_URL if set, otherwise asks the Neon CLI for the branch's connection string,
// so it never reads .env.local (which points at production).
const BRANCH = "Task/Outage"
const url = process.env.TASK_OUTAGE_DATABASE_URL ?? execFileSync(
    "npx", ["-y", "neon@latest", "connection-string", BRANCH],
    { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], shell: process.platform === "win32" },
).trim()

export default defineConfig({
    dialect: "postgresql",
    schema: "./db/task-outage.ts",
    out: "./drizzle-task-outage",
    schemaFilter: ["main"],
    dbCredentials: { url },
})

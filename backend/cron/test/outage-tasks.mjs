// Run and check the outage task job on production.
//
//   npm run test:outages -- run [YYYY-MM-DD]   run the job now (POST /run), skipping the midnight check;
//                                              optional date to pretend "today" is another day
//   npm run test:outages -- check              list every outage, whether the job has handled it, and its
//                                              "Prepare for outage" task (read-only)
//
// `run` makes real changes on production, exactly like the nightly run: it creates the tasks that are due.
// Running it again never creates a second task for the same outage.
//
// Uses .env.local (the same production settings as `npm run db:push` and `neon deploy`):
//   run:   API_KEY, NEON_BRANCH_ID, NEON_FUNCTION_HOST_SUFFIX (to build the function's URL)
//   check: DATABASE_URL_UNPOOLED
// The API key and connection string are never printed.
import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import pg from "pg"

const here = dirname(fileURLToPath(import.meta.url))
const [command, arg] = process.argv.slice(2)

function requireEnv(name) {
    const value = process.env[name]
    if (!value) throw new Error(`${name} is not set in .env.local`)
    return value
}

async function run(date) {
    const url = new URL(`https://${requireEnv("NEON_BRANCH_ID")}-outagetasks${requireEnv("NEON_FUNCTION_HOST_SUFFIX")}/run`)
    if (date) url.searchParams.set("date", date)
    console.log(`POST ${url}`)
    const res = await fetch(url, { method: "POST", headers: { Authorization: `Bearer ${requireEnv("API_KEY")}` } })
    console.log(`HTTP ${res.status}`)
    console.log(JSON.stringify(await res.json().catch(() => null), null, 2))
    if (!res.ok) process.exitCode = 1
}

async function check() {
    const client = new pg.Client({ connectionString: process.env.DATABASE_URL_UNPOOLED ?? requireEnv("DATABASE_URL") })
    await client.connect()
    try {
        await client.query("BEGIN READ ONLY")
        const { rows } = await client.query(readFileSync(join(here, "check.sql"), "utf8"))
        await client.query("COMMIT")
        console.log(`branch: ${process.env.NEON_BRANCH ?? "from .env.local"}`)
        console.table(rows)
    } finally {
        await client.end()
    }
}

const commands = { run: () => run(arg), check }
if (!commands[command]) {
    console.error("usage: npm run test:outages -- <run [YYYY-MM-DD]|check>")
    process.exit(1)
}
await commands[command]()

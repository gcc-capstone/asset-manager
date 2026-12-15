// Test helper for the outagetasks job on a Neon test branch (default: outage-test, a copy of production).
//
//   npm run test:outages -- seed            insert fresh DUMMY outages (seed.sql)
//   npm run test:outages -- run [date]      run the deployed job now (POST /run); optional YYYY-MM-DD to simulate a day
//   npm run test:outages -- check           show DUMMY outages and how many tasks each has (check.sql)
//   npm run test:outages -- reset           delete DUMMY outages and their tasks (reset.sql)
//
// Set OUTAGE_TEST_BRANCH to use another branch. Needs API_KEY in .env.local for `run`.
// Connection strings and the API key are read at runtime and never printed.
import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import pg from "pg"

const BRANCH = process.env.OUTAGE_TEST_BRANCH ?? "outage-test"
const here = dirname(fileURLToPath(import.meta.url))
const [command, arg] = process.argv.slice(2)

function neon(...args) {
    return execFileSync("npx", ["-y", "neon@latest", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim()
}

async function runSqlFile(name) {
    const client = new pg.Client({ connectionString: neon("connection-string", BRANCH) })
    await client.connect()
    try {
        const results = [await client.query(readFileSync(join(here, name), "utf8"))].flat()
        const last = results.at(-1)
        if (last.command === "SELECT") console.table(last.rows)
        else console.log(results.map((r) => `${r.command} ${r.rowCount}`).join(", "))
    } finally {
        await client.end()
    }
}

async function runJob(date) {
    const apiKey = process.env.API_KEY
    if (!apiKey) throw new Error("API_KEY is not set (add it to .env.local)")
    const fn = JSON.parse(neon("functions", "get", "outagetasks", "--branch", BRANCH, "--output", "json"))
    const base = (fn.invocation_url ?? fn.function?.invocation_url).replace(/\/$/, "")
    const url = `${base}/run${date ? `?date=${encodeURIComponent(date)}` : ""}`
    const res = await fetch(url, { method: "POST", headers: { Authorization: `Bearer ${apiKey}` } })
    console.log(`HTTP ${res.status}`)
    console.log(JSON.stringify(await res.json(), null, 2))
}

const commands = {
    seed: () => runSqlFile("seed.sql"),
    check: () => runSqlFile("check.sql"),
    reset: () => runSqlFile("reset.sql"),
    run: () => runJob(arg),
}

if (BRANCH === "production") {
    console.error("Refusing to run test commands against production. Use a test branch (OUTAGE_TEST_BRANCH).")
    process.exit(1)
}
if (!commands[command]) {
    console.error("usage: npm run test:outages -- <seed|run [YYYY-MM-DD]|check|reset>")
    process.exit(1)
}
console.log(`branch: ${BRANCH}`)
await commands[command]()

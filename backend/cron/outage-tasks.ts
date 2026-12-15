/**
 * Outage tasks: the `outagetasks` Neon Function, run daily at midnight US Eastern time by the
 * `outage-tasks-midnight` schedule trigger in neon.ts.
 *
 * For every outage in dev.outages that
 *   - has is_task_created = false,
 *   - and starts after today (Eastern date) and no more than one year from today,
 * it creates a "Prepare for outage on <start date>" task in dev.tasks, due 7 days before the outage starts,
 * and sets is_task_created = true.
 * Both happen in one transaction, so an outage is never marked without its task (or vice versa).
 * The tables are defined in db/schema.ts.
 *
 * It runs on production: the trigger is declared with `enabled: true` in neon.ts.
 *
 * Cron runs in UTC, so the trigger fires at 04:00 and 05:00 UTC and the job only acts on the run that is
 * midnight in America/New_York (04:00 UTC in summer, 05:00 UTC in winter).
 *
 * The function URL is public, so it only does work for genuine trigger deliveries:
 * parseTriggerDelivery checks the x-neon-trigger-invocation-id header that only Neon can set.
 *
 * For testing, POST /run with `Authorization: Bearer <API_KEY>` runs the job immediately (see manualRun).
 * Running it more than once never creates a second task for the same outage: is_task_created is set in the
 * same transaction, and the rows are locked (FOR UPDATE) so overlapping runs wait instead of double-creating.
 */
import { timingSafeEqual } from "node:crypto"
import { parseTriggerDelivery } from "@neon/functions/triggers"
import { attachDatabasePool } from "@neon/functions"
import { Pool } from "pg"

const TIME_ZONE = "America/New_York"
// Each task is titled "Prepare for outage on <start date>", e.g. "Prepare for outage on 2027-03-15"
const TASK_TITLE_PREFIX = "Prepare for outage on"
const DAYS_BEFORE_OUTAGE = 7

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 2 })
attachDatabasePool(pool)

/** Hour (0-23) and calendar date ("YYYY-MM-DD") of an instant in TIME_ZONE */
function localTime(instant: Date): { hour: number, date: string } {
    const parts = Object.fromEntries(
        new Intl.DateTimeFormat("en-CA", {
            timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23",
        }).formatToParts(instant).map((p) => [p.type, p.value]),
    )
    return { hour: Number(parts.hour), date: `${parts.year}-${parts.month}-${parts.day}` }
}

/** Creates the tasks for one Eastern calendar date. Returns the tasks that were created. */
async function createOutageTasks(today: string): Promise<{ taskId: string, outageId: string }[]> {
    const client = await pool.connect()
    try {
        /*
         Beginning of Transaction- ensures that if the cron job crashes through execution, the tables aren't corrupted
         (for instance, if a task is created and the cron job crashes before setting outage.is_task_created to true)
         The transaction ensures this doesn't happen by rolling back any partially completed work.
        */
        await client.query("BEGIN")

        /*
         For every outage in dev.outages that
          has is_task_created = false,
          and starts after today (Eastern date) and no more than one year from today,
          it creates a "Prepare for outage on <start date>" task due 7 days before the outage starts and sets is_task_created = true.
         Both happen in one transaction, so an outage is never marked without its task (or vice versa).
         New tasks are open (is_completed = 0).
        */
        const { rows } = await client.query<{ task_id: string, outage_id: string }>(
            `WITH due AS (
                 SELECT id
                 FROM dev.outages
                 WHERE NOT is_task_created
                   AND start_date > $1::date
                   AND start_date <= ($1::date + interval '1 year')::date
                 FOR UPDATE
             ),
             marked AS (
                 UPDATE dev.outages o
                 SET is_task_created = true
                 FROM due
                 WHERE o.id = due.id
                 RETURNING o.id, o.start_date
             )
             INSERT INTO dev.tasks (outage_id, title, is_completed, due_date)
             SELECT id, $2 || ' ' || to_char(start_date, 'YYYY-MM-DD'), 0, start_date - $3::int
             FROM marked
             RETURNING id AS task_id, outage_id`,
            [today, TASK_TITLE_PREFIX, DAYS_BEFORE_OUTAGE],
        )

        /*
         Finalizes the transaction.
        */
        await client.query("COMMIT")

        return rows.map((r) => ({ taskId: r.task_id, outageId: r.outage_id }))
    } catch (err) {
        /*
         In case of exception, roll back (undo) any partially completed work.
        */
        await client.query("ROLLBACK").catch(() => {})
        throw err
    } finally {
        client.release()
    }
}

/** Runs the job for one Eastern calendar date and builds the response. Shared by scheduled and manual runs. */
async function runForDate(today: string, source: "schedule" | "manual"): Promise<Response> {
    // Only branches whose schema is up to date with db/schema.ts have dev.outages.is_task_created; do nothing elsewhere
    const { rows } = await pool.query<{ exists: boolean }>(
        `SELECT to_regclass('dev.tasks') IS NOT NULL
            AND EXISTS (SELECT 1 FROM information_schema.columns
                        WHERE table_schema = 'dev' AND table_name = 'outages' AND column_name = 'is_task_created') AS exists`,
    )
    if (!rows[0].exists) {
        console.log("outagetasks: dev.outages.is_task_created / dev.tasks not found on this branch; skipping")
        return Response.json({ ok: true, skipped: "tables not found" })
    }

    try {
        const created = await createOutageTasks(today)
        console.log(`outagetasks (${source}): ${today} created ${created.length} task(s)`)
        return Response.json({ ok: true, source, date: today, created })
    } catch (err) {
        console.error("outagetasks: failed, nothing was changed", err)
        return Response.json({ ok: false, error: "job failed" }, { status: 500 })
    }
}

/** True if the request carries `Authorization: Bearer <API_KEY>` (constant-time comparison) */
function hasValidApiKey(request: Request): boolean {
    const apiKey = process.env.API_KEY
    const header = request.headers.get("authorization")
    if (!apiKey || !header?.startsWith("Bearer ")) return false
    const provided = Buffer.from(header.slice("Bearer ".length))
    const expected = Buffer.from(apiKey)
    return provided.byteLength === expected.byteLength && timingSafeEqual(provided, expected)
}

/**
 * Manual run for testing: POST /run with `Authorization: Bearer <API_KEY>`.
 * Ignores the midnight check. "Today" is the current Eastern date, or `?date=YYYY-MM-DD` to simulate another day.
 */
async function manualRun(request: Request, url: URL): Promise<Response> {
    if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers: { Allow: "POST" } })
    if (!hasValidApiKey(request)) return Response.json({ error: "Unauthorized" }, { status: 401 })

    const date = url.searchParams.get("date")
    if (date !== null && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`)))) {
        return Response.json({ error: "date must be YYYY-MM-DD" }, { status: 400 })
    }
    return runForDate(date ?? localTime(new Date()).date, "manual")
}

export default {
    async fetch(request: Request): Promise<Response> {
        const url = new URL(request.url)
        if (url.pathname === "/run") return manualRun(request, url)

        const parsed = await parseTriggerDelivery(request)
        if (!parsed.ok) {
            const status = parsed.error === "invalid_body" ? 400 : 401
            return new Response(parsed.error, { status })
        }
        const invocation = parsed.invocation
        if (invocation.type !== "schedule") {
            return new Response("unexpected trigger type", { status: 400 })
        }

        // Use the scheduled time (not "now") so a slightly late delivery still counts as its midnight run
        const { hour, date: today } = localTime(new Date(invocation.data.scheduledAt))
        if (hour !== 0) {
            console.log(`outagetasks: ${invocation.data.scheduledAt} is ${hour}:00 in ${TIME_ZONE}, not midnight; skipping`)
            return Response.json({ ok: true, skipped: "not local midnight" })
        }
        return runForDate(today, "schedule")
    },
}

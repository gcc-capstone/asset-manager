/**
 * Starts the outage task job (the `outagetasks` Neon Function, cron/outage-tasks.ts) right away,
 * instead of waiting for its nightly run. POST /outages calls this after saving a new outage,
 * so the outage's "Prepare for outage" task is created within seconds when it's due.
 *
 * It calls the job's POST /run with the shared API_KEY. functionBaseUrl finds the job on the same
 * branch (or on localhost under `neon dev`). Running the job is safe at any time: it never creates
 * a second task for the same outage.
 *
 * Never throws: if the call fails, the error is logged and the nightly run creates the task instead.
 */
import { functionBaseUrl } from "@neon/env"

const TIMEOUT_MS = 30_000

export async function runOutageTaskJob(apiKey: string): Promise<void> {
    try {
        const res = await fetch(`${functionBaseUrl("outagetasks")}/run`, {
            method: "POST",
            headers: { Authorization: `Bearer ${apiKey}` },
            signal: AbortSignal.timeout(TIMEOUT_MS),
        })
        const body = await res.json().catch(() => null) as { created?: unknown[] } | null
        if (!res.ok) {
            console.error(`outage task job: HTTP ${res.status}; the nightly run will create any missing tasks`, body)
            return
        }
        console.log(`outage task job: created ${body?.created?.length ?? 0} task(s)`)
    } catch (err) {
        console.error("outage task job: could not be reached; the nightly run will create any missing tasks", err)
    }
}

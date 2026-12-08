/**
 * Hello Cron: the `cron` Neon Function, run every hour by the `every-hour` schedule trigger in neon.ts.
 *
 * The function URL is public, so it only does work for genuine trigger deliveries:
 * parseTriggerDelivery checks the x-neon-trigger-invocation-id header that only Neon can set.
 */
import { parseTriggerDelivery } from "@neon/functions/triggers"

export default {
    async fetch(request: Request): Promise<Response> {
        const parsed = await parseTriggerDelivery(request)
        if (!parsed.ok) {
            const status = parsed.error === "invalid_body" ? 400 : 401
            return new Response(parsed.error, { status })
        }

        const invocation = parsed.invocation
        if (invocation.type !== "schedule") {
            return new Response("unexpected trigger type", { status: 400 })
        }

        console.log(`Hello Cron Function (scheduled at ${invocation.data.scheduledAt})`)
        return Response.json({ ok: true, scheduledAt: invocation.data.scheduledAt })
    },
}

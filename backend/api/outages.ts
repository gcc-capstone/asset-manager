/**
 *
 *   POST /outages                  body: { unitId, startDate, endDate, type, description, tagIds, flag? }
 *   GET  /outages                  every outage
 *   GET  /outages?unitId=<uuid>    outages on one unit
 *   GET  /outages?tagId=<uuid>     outages that cover one tag (filters can be combined)
 *   GET  /outages/:id              one outage
 *   GET  /units                    units with their plant (for the form's unit picker)
 *   GET  /units/:unitId/tags       tags on a unit (for the form's tag picker)
 *
 */
import { Hono } from "hono"
import { waitUntil } from "@neon/functions"
import { and, asc, eq, inArray, type SQL } from "drizzle-orm"
import type { NodePgDatabase } from "drizzle-orm/node-postgres"
import { outageTags, outageTypes, outages, plants, tags, units } from "../db/schema"

type Db = NodePgDatabase
type FieldErrors = Record<string, string[]>

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i


/** True for a real calendar date written as YYYY-MM-DD (rejects 2027-02-30) */
function isIsoDate(value: unknown): value is string {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
    const date = new Date(`${value}T00:00:00Z`)
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
}

/** Checks the request body. Returns the cleaned input or the errors by field. */
function validateCreateOutage(body: unknown) {
    const fields: FieldErrors = {}
    const add = (field: string, message: string) => (fields[field] ??= []).push(message)
    const b = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>

    if (typeof b.unitId !== "string" || !UUID.test(b.unitId)) add("unitId", "Pick a unit")

    const startOk = isIsoDate(b.startDate)
    const endOk = isIsoDate(b.endDate)
    if (!startOk) add("startDate", "Start date must be a real date (YYYY-MM-DD)")
    if (!endOk) add("endDate", "End date must be a real date (YYYY-MM-DD)")
    if (startOk && endOk && (b.endDate as string) < (b.startDate as string)) {
        add("endDate", "End date must be on or after the start date")
    }

    if (typeof b.type !== "string" || !(outageTypes as readonly string[]).includes(b.type)) {
        add("type", "Type must be Major or Minor")
    }

    const description = typeof b.description === "string" ? b.description.trim() : ""
    if (!description) add("description", "Add a description")
    else if (description.length > 2000) add("description", "Keep the description under 2000 characters")

    let tagIds: string[] = []
    if (!Array.isArray(b.tagIds) || b.tagIds.length === 0) add("tagIds", "Select at least one tag")
    else if (!b.tagIds.every(id => typeof id === "string" && UUID.test(id))) add("tagIds", "Tag ids must be UUIDs")
    else tagIds = [...new Set(b.tagIds as string[])]

    let flag: string | null = null
    if (b.flag !== undefined && b.flag !== null) {
        if (typeof b.flag !== "string") add("flag", "Flag must be text")
        else if (b.flag.trim().length > 60) add("flag", "Keep the flag under 60 characters")
        else flag = b.flag.trim() || null
    }

    if (Object.keys(fields).length) return { ok: false as const, fields }
    return {
        ok: true as const,
        value: {
            unitId: b.unitId as string,
            startDate: b.startDate as string,
            endDate: b.endDate as string,
            type: b.type as (typeof outageTypes)[number],
            description,
            tagIds,
            flag,
        },
    }
}


/** Outages matching the filters, with their unit, plant and covered tags, earliest first */
async function findOutages(db: Db, filter: { id?: string, unitId?: string, tagId?: string }) {
    const conditions: SQL[] = []
    if (filter.id) conditions.push(eq(outages.id, filter.id))
    if (filter.unitId) conditions.push(eq(outages.unitId, filter.unitId))
    if (filter.tagId) {
        conditions.push(inArray(outages.id,
            db.select({ id: outageTags.outageId }).from(outageTags).where(eq(outageTags.tagId, filter.tagId))))
    }

    const rows = await db
        .select({
            id: outages.id, unitId: outages.unitId, unitName: units.name,
            plantId: plants.id, plantName: plants.name,
            startDate: outages.startDate, endDate: outages.endDate,
            type: outages.type, description: outages.description, flag: outages.flag,
        })
        .from(outages)
        .innerJoin(units, eq(units.id, outages.unitId))
        .innerJoin(plants, eq(plants.id, units.plantId))
        .where(conditions.length ? and(...conditions) : undefined)
        .orderBy(asc(outages.startDate), asc(outages.id))
    if (rows.length === 0) return []

    // Covered tags for all of these outages in one query
    const tagRows = await db
        .select({ outageId: outageTags.outageId, id: tags.id, tagNumber: tags.tagNumber })
        .from(outageTags)
        .innerJoin(tags, eq(tags.id, outageTags.tagId))
        .where(inArray(outageTags.outageId, rows.map(r => r.id)))
        .orderBy(asc(tags.tagNumber))
    const byOutage = new Map<string, { id: string, tagNumber: string }[]>()
    for (const t of tagRows) byOutage.set(t.outageId, [...(byOutage.get(t.outageId) ?? []), { id: t.id, tagNumber: t.tagNumber }])

    return rows.map(r => ({ ...r, tags: byOutage.get(r.id) ?? [] }))
}

/**
 * @param afterCreate called after an outage is saved (e.g. to start the outage task job). It runs with
 *   waitUntil, after the response is sent, so it never slows down or fails the request.
 */
export function outageRoutes(db: Db, options: { afterCreate?: () => Promise<void> } = {}) {
    const app = new Hono()

        // list, filtered by unit and/or tag
    app.get("/outages", async (ctx) => {
        const unitId = ctx.req.query("unitId")
        const tagId = ctx.req.query("tagId")
        const fields: FieldErrors = {}
        if (unitId !== undefined && !UUID.test(unitId)) fields.unitId = ["unitId must be a UUID"]
        if (tagId !== undefined && !UUID.test(tagId)) fields.tagId = ["tagId must be a UUID"]
        if (Object.keys(fields).length) return ctx.json({ error: "Invalid filter", fields }, 400)
        return ctx.json(await findOutages(db, { unitId, tagId }))
    })

    app.get("/outages/:id", async (ctx) => {
        const id = ctx.req.param("id")
        if (!UUID.test(id)) return ctx.json({ error: "Not found" }, 404)
        const [outage] = await findOutages(db, { id })
        return outage ? ctx.json(outage) : ctx.json({ error: "Not found" }, 404)
    })

        // create outages
    app.post("/outages", async (ctx) => {
        const body = await ctx.req.json().catch(() => undefined)
        if (body === undefined) return ctx.json({ error: "Body must be JSON" }, 400)

        const result = validateCreateOutage(body)
        if (!result.ok) return ctx.json({ error: "Invalid outage", fields: result.fields }, 400)
        const input = result.value

        // Checks the unit exists and every tag is on that unit. The unit also gives the outage its plant.
        const [unit] = await db.select({ id: units.id, plantId: units.plantId }).from(units).where(eq(units.id, input.unitId))
        if (!unit) return ctx.json({ error: "Invalid outage", fields: { unitId: ["That unit does not exist"] } }, 400)

        const found = await db.select({ id: tags.id }).from(tags)
            .where(and(eq(tags.unitId, input.unitId), inArray(tags.id, input.tagIds)))
        const onUnit = new Set(found.map(t => t.id))
        const notOnUnit = input.tagIds.filter(id => !onUnit.has(id))
        if (notOnUnit.length) {
            return ctx.json({ error: "Invalid outage", fields: { tagIds: [`These tags are not on this unit: ${notOnUnit.join(", ")}`] } }, 400)
        }

        // Outage and its tags are saved together: if anything fails, nothing is saved
        const outageId = await db.transaction(async (tx) => {
            const [created] = await tx.insert(outages).values({
                unitId: input.unitId, startDate: input.startDate, endDate: input.endDate,
                type: input.type, description: input.description, flag: input.flag,
                // plant_id comes from the unit (not the request), so it always matches the unit's plant
                plantId: unit.plantId,
                // No "Prepare for outage" task yet; the nightly outagetasks job creates it and sets this to true
                isTaskCreated: false,
            }).returning({ id: outages.id })
            await tx.insert(outageTags).values(input.tagIds.map(tagId => ({ outageId: created.id, tagId })))


            return created.id
        })

        // Start the outage task job now, so the new outage gets its "Prepare for outage" task
        // without waiting for midnight. It finishes in the background after this response.
        if (options.afterCreate) waitUntil(options.afterCreate())

        const [outage] = await findOutages(db, { id: outageId })
        return ctx.json(outage, 201)
    })

    app.get("/units", async (ctx) => ctx.json(await db
        .select({ id: units.id, name: units.name, plantId: plants.id, plantName: plants.name })
        .from(units).innerJoin(plants, eq(plants.id, units.plantId))
        .orderBy(asc(plants.name), asc(units.name))))

    app.get("/units/:unitId/tags", async (ctx) => {
        const unitId = ctx.req.param("unitId")
        if (!UUID.test(unitId)) return ctx.json({ error: "Not found" }, 404)
        const [unit] = await db.select({ id: units.id }).from(units).where(eq(units.id, unitId))
        if (!unit) return ctx.json({ error: "Not found" }, 404)
        return ctx.json(await db.select({ id: tags.id, tagNumber: tags.tagNumber, tadId: tags.tadId })
            .from(tags).where(eq(tags.unitId, unitId)).orderBy(asc(tags.tagNumber)))
    })

    return app
}
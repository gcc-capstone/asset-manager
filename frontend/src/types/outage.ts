/**
 * Frontend types for outages and the units/tags they belong to.
 * They mirror the `units`, `tags`, `outages` and `outage_tags` tables in backend/db/schema.ts.
 * Dates are "YYYY-MM-DD" strings, matching Postgres `date` columns.
 */

export const OUTAGE_TYPES = ["Major", "Minor"] as const

/** "Major" or "Minor" */
export type OutageType = typeof OUTAGE_TYPES[number]

/** A unit at a plant (e.g. "Unit 1" at Beaver Valley) */
export type Unit = {
    id: string
    plantId: string
    plantName: string
    name: string
}

/** One installed valve on a unit */
export type Tag = {
    id: string
    tagNumber: string
}

/** A saved outage, with its unit, plant and the tags it covers (shape returned by GET /outages) */
export type Outage = {
    id: string
    unitId: string
    unitName: string
    plantId: string
    plantName: string
    startDate: string
    endDate: string
    type: OutageType
    description: string
    flag: string | null
    tags: Tag[]
}

/** What the create-outage form sends to the API */
export type NewOutage = {
    unitId: string
    startDate: string
    endDate: string
    type: OutageType
    description: string
    /** Optional short note such as "Waiting on parts" */
    flag: string | null
    tagIds: string[]
}

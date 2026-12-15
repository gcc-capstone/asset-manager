/** Shapes sent and returned by backend/api/outages.ts. Dates are "YYYY-MM-DD" strings. */

export const OUTAGE_TYPES = ["Major", "Minor"] as const

export type OutageType = typeof OUTAGE_TYPES[number]

export type Unit = {
    id: string
    name: string
    plantId: string
    plantName: string
}

/** One installed valve on a unit */
export type Tag = {
    id: string
    tagNumber: string
}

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

/** What the Add outage form sends */
export type NewOutage = {
    unitId: string
    startDate: string
    endDate: string
    type: OutageType
    description: string
    tagIds: string[]
}

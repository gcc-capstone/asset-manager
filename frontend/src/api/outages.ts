/**
 * Outage API calls used by the outage pages.
 *
 * Endpoints expected from the backend (backend/api/index.ts):
 *   GET  /units                  list units, each with its plant name
 *   GET  /units/:unitId/tags     list the tags on one unit
 *   GET  /outages                list all outages (each with its tags)
 *   GET  /outages?unitId=<id>    list outages for one unit
 *   POST /outages                create an outage
 *                                body: { unitId, startDate, endDate, type, description, flag, tagIds }
 *   PATCH /outages/:id           change an outage's flag
 *                                body: { flag: string | null }   (null removes it)
 *
 * Each endpoint returns outages with their covered tags: { ...outage row, tags: Tag[] }.
 * A repeating outage is created with one POST per occurrence.
 *
 * When VITE_API_URL is not set (see frontend/.env.example), these calls use the in-memory
 * mock in src/mocks/outages.ts so the pages can be used before the endpoints exist.
 */
import type { NewOutage, Outage, Tag, Unit } from "../types/outage"
import * as mock from "../mocks/outages"

const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "")
const API_KEY = import.meta.env.VITE_API_KEY as string | undefined

/** True when the app is using mock data instead of the backend */
export const usingMockApi = !API_URL

/** An error returned by the API, with its message ready to show to the user */
export class ApiError extends Error {
    status: number

    constructor(message: string, status: number) {
        super(message)
        this.name = "ApiError"
        this.status = status
    }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const headers: Record<string, string> = { "Content-Type": "application/json" }
    if (API_KEY) headers.Authorization = `Bearer ${API_KEY}`

    let response: Response
    try {
        response = await fetch(`${API_URL}${path}`, { ...init, headers: { ...headers, ...init?.headers } })
    } catch {
        throw new ApiError("Could not reach the server. Check your connection and try again.", 0)
    }

    if (!response.ok) {
        const body = await response.json().catch(() => null) as { error?: string } | null
        throw new ApiError(body?.error ?? `Request failed (${response.status})`, response.status)
    }
    return await response.json() as T
}

export function fetchUnits(): Promise<Unit[]> {
    if (usingMockApi) return mock.fetchUnits()
    return request<Unit[]>("/units")
}

export function fetchUnitTags(unitId: string): Promise<Tag[]> {
    if (usingMockApi) return mock.fetchUnitTags(unitId)
    return request<Tag[]>(`/units/${encodeURIComponent(unitId)}/tags`)
}

/** All outages, or only those for one unit when unitId is given */
export function fetchOutages(unitId?: string): Promise<Outage[]> {
    if (usingMockApi) return mock.fetchOutages(unitId)
    const query = unitId ? `?unitId=${encodeURIComponent(unitId)}` : ""
    return request<Outage[]>(`/outages${query}`)
}

export function createOutage(outage: NewOutage): Promise<Outage> {
    if (usingMockApi) return mock.createOutage(outage)
    return request<Outage>("/outages", { method: "POST", body: JSON.stringify(outage) })
}

/** Sets an outage's flag, or removes it with null */
export function updateOutageFlag(outageId: string, flag: string | null): Promise<Outage> {
    if (usingMockApi) return mock.updateOutageFlag(outageId, flag)
    return request<Outage>(`/outages/${encodeURIComponent(outageId)}`, { method: "PATCH", body: JSON.stringify({ flag }) })
}

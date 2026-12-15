/**
 * Calls to the outage endpoints in backend/api/outages.ts.
 * Requests go to /api on the dev server, which forwards them to the backend and adds
 * the API key (see vite.config.ts), so the key is never sent to the browser.
 */
import type { NewOutage, Outage, Tag, Unit } from "../types/outage"

async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await fetch(`/api${path}`, init)
    // Anything that isn't JSON came from the dev server, not the API
    const body = await response.json().catch(() => {
        throw new Error("Could not reach the API. Check that it is running and that API_URL is right in frontend/.env.local.")
    })
    if (!response.ok) {
        // The API explains invalid fields as { error, fields: { [field]: string[] } }
        const reasons = Object.values((body.fields ?? {}) as Record<string, string[]>).flat()
        throw new Error(reasons.length ? `${reasons.join(". ")}.` : body.error ?? `Request failed (${response.status})`)
    }
    return body as T
}

export function fetchUnits(): Promise<Unit[]> {
    return request("/units")
}

export function fetchUnitTags(unitId: string): Promise<Tag[]> {
    return request(`/units/${unitId}/tags`)
}

/** Outages on every unit */
export function fetchOutages(): Promise<Outage[]> {
    return request("/outages")
}

/** Saves an outage and returns it as stored in the database */
export function createOutage(outage: NewOutage): Promise<Outage> {
    return request("/outages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(outage),
    })
}

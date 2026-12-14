/**
 * Date and label helpers for outages. Dates are "YYYY-MM-DD" strings, always handled as local dates
 * so they never shift a day because of time zones. Repeat logic is carried over from
 * ui-prototype/src/data/Recurrence.ts.
 */
import type { Unit } from "../../types/outage"

/** Repeating outages are created this many years ahead (or until their end date, if sooner) */
export const RECURRENCE_HORIZON_YEARS = 5

/** Safety cap so a tiny interval can't create thousands of outages */
const MAX_OCCURRENCES = 60

/** Quick-pick intervals shown in the Add outage form (typical refueling / maintenance cycles) */
export const COMMON_INTERVALS_MONTHS = [12, 18, 24]

/** Longest flag allowed */
export const FLAG_MAX_LENGTH = 60

function toDateString(date: Date): string {
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-")
}

function fromDateString(date: string): Date {
    const [year, month, day] = date.split("-").map(Number)
    return new Date(year, month - 1, day)
}

/** Today's date as "YYYY-MM-DD" */
export function todayString(): string {
    return toDateString(new Date())
}

/** "2027-03-15" → "Mar 15, 2027" */
export function formatDate(date: string): string {
    return fromDateString(date).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })
}

/** Number of days an outage lasts, counting both the start and end day */
export function durationDays(start: string, end: string): number {
    return Math.round((fromDateString(end).getTime() - fromDateString(start).getTime()) / 86_400_000) + 1
}

export function addDays(date: string, days: number): string {
    const result = fromDateString(date)
    result.setDate(result.getDate() + days)
    return toDateString(result)
}

/** Adds months; if the day doesn't exist in the target month it uses that month's last day (Jan 31 + 1 = Feb 28/29) */
export function addMonths(date: string, months: number): string {
    const [year, month, day] = date.split("-").map(Number)
    const target = new Date(year, month - 1 + months, 1)
    const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()
    target.setDate(Math.min(day, lastDay))
    return toDateString(target)
}

/**
 * Start/end dates for every occurrence of a repeating outage. The first occurrence is the one entered;
 * later ones start `everyMonths` apart and last the same number of days. Stops at `until` or the 5-year horizon.
 */
export function outageOccurrences(start: string, end: string, everyMonths: number, until: string | null): { start: string, end: string }[] {
    const lengthDays = durationDays(start, end) - 1
    const horizon = addMonths(todayString(), RECURRENCE_HORIZON_YEARS * 12)
    const lastStart = until && until < horizon ? until : horizon

    const occurrences: { start: string, end: string }[] = []
    for (let i = 0; i < MAX_OCCURRENCES; i++) {
        const occurrenceStart = addMonths(start, i * everyMonths)
        if (i > 0 && occurrenceStart > lastStart) break
        occurrences.push({ start: occurrenceStart, end: addDays(occurrenceStart, lengthDays) })
    }
    return occurrences
}

/** "Upcoming", "In progress" or "Ended" */
export function outageStatus(start: string, end: string): string {
    const today = todayString()
    if (end < today) return "Ended"
    return start <= today ? "In progress" : "Upcoming"
}

/** "Limerick Generating Station – Unit 2" */
export function unitLabel(unit: Unit | undefined): string {
    return unit ? `${unit.plantName} – ${unit.name}` : "Unknown unit"
}

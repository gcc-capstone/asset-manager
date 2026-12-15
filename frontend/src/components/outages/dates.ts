/** Parses "YYYY-MM-DD" as a local date, so it never shifts a day because of time zones */
function parseDate(date: string): Date {
    return new Date(`${date}T00:00`)
}

/** Today as "YYYY-MM-DD" */
export function todayString(): string {
    return new Date().toLocaleDateString("en-CA")
}

/** "2027-03-15" → "Mar 15, 2027" */
export function formatDate(date: string): string {
    return parseDate(date).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })
}

/** Length of an outage, counting both the start and end day, e.g. "26 days" */
export function formatDuration(start: string, end: string): string {
    const days = Math.round((parseDate(end).getTime() - parseDate(start).getTime()) / 86_400_000) + 1
    return `${days} day${days === 1 ? "" : "s"}`
}

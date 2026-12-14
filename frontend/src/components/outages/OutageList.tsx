import type { Outage, Unit } from "../../types/outage"
import { durationDays, formatDate, outageStatus, unitLabel } from "./outageUtils"

/** Outage cards, soonest first: dates, length, status, type, flag, description and covered tags */
export default function OutageList({ outages, units, selectedId, onSelect, showUnit }: {
    outages: Outage[]
    units: Unit[]
    selectedId: string | null
    onSelect: (outage: Outage) => void
    /** Show which unit each outage is on (when the list isn't filtered to one unit) */
    showUnit: boolean
}) {
    const sorted = [...outages].sort((a, b) => a.startDate.localeCompare(b.startDate))

    return (
        <ul>
            {sorted.map(outage => {
                const selected = outage.id === selectedId
                return (
                    <li key={outage.id}>
                        <article>
                            <h3>
                                <button type="button" onClick={() => onSelect(outage)} aria-pressed={selected}>
                                    {formatDate(outage.startDate)} – {formatDate(outage.endDate)}
                                </button>
                                {selected && " ✓ viewing"}
                            </h3>
                            {showUnit && <p>{unitLabel(units.find(unit => unit.id === outage.unitId))}</p>}
                            <p>
                                {durationDays(outage.startDate, outage.endDate)} days · {outageStatus(outage.startDate, outage.endDate)}
                                {" · "}{outage.type}
                                {outage.flag && <> · <strong>Flag: {outage.flag}</strong></>}
                            </p>
                            <p style={{ whiteSpace: "pre-line" }}>{outage.description}</p>
                            <p>
                                Tags: {outage.tags.length === 0 ? "none" : outage.tags.map(tag => tag.tagNumber).join(", ")}
                            </p>
                        </article>
                    </li>
                )
            })}
        </ul>
    )
}

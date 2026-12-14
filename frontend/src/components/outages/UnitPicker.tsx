import { useState } from "react"
import type { Unit } from "../../types/outage"

/**
 * Searchable list of units grouped by plant, with how many outages each has.
 * Typing filters by plant or unit name (e.g. "limerick 2").
 */
export default function UnitPicker({ units, outageCounts, selectedUnitId, onSelect }: {
    units: Unit[]
    /** Outages per unit id (for the counts next to each unit) */
    outageCounts: Map<string, number>
    selectedUnitId: string
    /** "" selects all units */
    onSelect: (unitId: string) => void
}) {
    const [search, setSearch] = useState("")

    // Every word typed must appear in "<plant name> <unit name>"
    const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean)
    const matches = units.filter(unit => {
        const text = `${unit.plantName} ${unit.name}`.toLowerCase()
        return words.every(word => text.includes(word))
    })
    const plants = [...new Set(matches.map(unit => unit.plantName))]
    const total = [...outageCounts.values()].reduce((sum, count) => sum + count, 0)

    return (
        <div>
            <h2>Units</h2>
            <label>
                Search plants and units
                <br />
                <input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="e.g. limerick 2" />
            </label>

            <p>
                <button type="button" onClick={() => onSelect("")} aria-pressed={selectedUnitId === ""}>
                    All units ({total})
                </button>
                {selectedUnitId === "" && " ✓"}
            </p>

            {plants.length === 0 && <p>No plants or units match "{search}".</p>}

            {plants.map(plant => (
                <div key={plant}>
                    <h3>{plant}</h3>
                    <ul>
                        {matches.filter(unit => unit.plantName === plant).map(unit => (
                            <li key={unit.id}>
                                <button type="button" onClick={() => onSelect(unit.id)} aria-pressed={unit.id === selectedUnitId}>
                                    {unit.name} ({outageCounts.get(unit.id) ?? 0})
                                </button>
                                {unit.id === selectedUnitId && " ✓"}
                            </li>
                        ))}
                    </ul>
                </div>
            ))}
        </div>
    )
}

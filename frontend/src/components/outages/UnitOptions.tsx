import type { Unit } from "../../types/outage"

/** <option>s for a unit dropdown, grouped by plant */
export default function UnitOptions({ units }: { units: Unit[] }) {
    const plants = new Map(units.map(unit => [unit.plantId, unit.plantName]))

    return [...plants].map(([plantId, plantName]) => (
        <optgroup key={plantId} label={plantName}>
            {units.filter(unit => unit.plantId === plantId).map(unit => (
                <option key={unit.id} value={unit.id}>{unit.name}</option>
            ))}
        </optgroup>
    ))
}

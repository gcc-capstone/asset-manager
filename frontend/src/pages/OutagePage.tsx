import { useEffect, useState } from "react"
import { fetchOutages, fetchUnits } from "../api/outages"
import AddOutageModal from "../components/outages/AddOutageModal"
import OutageCard from "../components/outages/OutageCard"
import UnitOptions from "../components/outages/UnitOptions"
import type { Outage, Unit } from "../types/outage"
import "../components/outages/outages.css"

/** Outages saved in the database, for all units or one unit, plus an "Add outage" button */
export default function OutagePage() {
    const [units, setUnits] = useState<Unit[]>([])
    const [outages, setOutages] = useState<Outage[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    /* Unit to show outages for ("" = all units) */
    const [unitId, setUnitId] = useState("")
    const [adding, setAdding] = useState(false)
    const [notice, setNotice] = useState("")

    useEffect(() => {
        Promise.all([fetchUnits(), fetchOutages()])
            .then(([loadedUnits, loadedOutages]) => {
                setUnits(loadedUnits)
                setOutages(loadedOutages)
            })
            .catch((err: Error) => setError(err.message))
            .finally(() => setLoading(false))
    }, [])

    const shown = outages
        .filter(outage => !unitId || outage.unitId === unitId)
        .sort((a, b) => a.startDate.localeCompare(b.startDate))
    const ready = !loading && !error

    function handleCreated(outage: Outage) {
        setOutages(current => [...current, outage])
        // Keep the new outage visible if the list was showing a different unit
        if (unitId) setUnitId(outage.unitId)
        setNotice("Added 1 outage.")
        setAdding(false)
    }

    return (
        <main className="outage-page">
            <div className="outage-row">
                <h1>Outages {ready && <span className="outage-muted">{shown.length}</span>}</h1>
                <button type="button" className="outage-button primary" disabled={!ready}
                    onClick={() => { setNotice(""); setAdding(true) }}>
                    + Add outage
                </button>
            </div>

            <label className="outage-filter">
                Unit
                <select value={unitId} disabled={!ready} onChange={e => { setUnitId(e.target.value); setNotice("") }}>
                    <option value="">All units</option>
                    <UnitOptions units={units} />
                </select>
            </label>

            {notice && <p className="outage-notice" role="status">{notice}</p>}
            {loading && <p className="outage-muted">Loading outages…</p>}
            {error && <p className="outage-error" role="alert">Could not load outages. {error}</p>}

            {ready && shown.length === 0 && (
                <p className="outage-empty">No outages scheduled. Click <b>+ Add outage</b> to schedule one.</p>
            )}
            {shown.map(outage => <OutageCard key={outage.id} outage={outage} />)}

            {adding && (
                <AddOutageModal units={units} initialUnitId={unitId} onCreated={handleCreated} onClose={() => setAdding(false)} />
            )}
        </main>
    )
}

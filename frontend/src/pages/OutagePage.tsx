import { useEffect, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { fetchOutages, fetchUnits, updateOutageFlag, usingMockApi } from "../api/outages"
import AddOutageDialog from "../components/outages/AddOutageDialog"
import OutageDetails from "../components/outages/OutageDetails"
import OutageList from "../components/outages/OutageList"
import UnitPicker from "../components/outages/UnitPicker"
import { todayString, unitLabel } from "../components/outages/outageUtils"
import type { Outage, Unit } from "../types/outage"

type Loaded<T> = { data: T, error: string | null }

/* Layout only: three columns, with the unit list and the details panel staying in view while the list scrolls */
const columns = { display: "flex", gap: 24, alignItems: "flex-start", textAlign: "left" } as const
const stickyColumn = { position: "sticky", top: 0, maxHeight: "100vh", overflowY: "auto", flexShrink: 0 } as const

/**
 * Outages for one unit (/outages?unitId=<id>) or all units. Left: searchable unit list.
 * Middle: upcoming outages, with a button to add one. Right: details of the selected outage.
 */
export default function OutagePage() {
    const [searchParams, setSearchParams] = useSearchParams()
    const unitId = searchParams.get("unitId") ?? ""

    const [units, setUnits] = useState<Loaded<Unit[]> | null>(null)
    const [outages, setOutages] = useState<Loaded<Outage[]> | null>(null)
    const [selectedId, setSelectedId] = useState<string | null>(null)
    const [showPast, setShowPast] = useState(false)
    /* Whether the left units panel is expanded; collapsing it gives the outage list more room */
    const [unitsOpen, setUnitsOpen] = useState(true)
    const [adding, setAdding] = useState(false)
    const [notice, setNotice] = useState("")

    useEffect(() => {
        let cancelled = false
        fetchUnits()
            .then(data => { if (!cancelled) setUnits({ data, error: null }) })
            .catch((err: Error) => { if (!cancelled) setUnits({ data: [], error: err.message }) })
        fetchOutages()
            .then(data => { if (!cancelled) setOutages({ data, error: null }) })
            .catch((err: Error) => { if (!cancelled) setOutages({ data: [], error: err.message }) })
        return () => { cancelled = true }
    }, [])

    const unitList = units?.data ?? []
    const allOutages = outages?.data ?? []
    const today = todayString()

    // Only outages that haven't ended, unless "Show past outages" is ticked
    const shown = allOutages.filter(outage => showPast || outage.endDate >= today)
    const outageCounts = new Map<string, number>()
    for (const outage of shown) outageCounts.set(outage.unitId, (outageCounts.get(outage.unitId) ?? 0) + 1)
    const listed = unitId ? shown.filter(outage => outage.unitId === unitId) : shown

    const selected = allOutages.find(outage => outage.id === selectedId) ?? null
    const selectedUnit = unitList.find(unit => unit.id === unitId)

    function selectUnit(id: string) {
        setSearchParams(id ? { unitId: id } : {})
        setNotice("")
    }

    function handleCreated(created: Outage[]) {
        setOutages(current => ({ data: [...(current?.data ?? []), ...created], error: current?.error ?? null }))
        setSelectedId(created[0]?.id ?? null)
        setNotice(`Added ${created.length === 1 ? "1 outage" : `${created.length} outages`}.`)
        setAdding(false)
        // Show the new outage even if another unit was selected
        if (unitId && created[0] && created[0].unitId !== unitId) setSearchParams({ unitId: created[0].unitId })
    }

    async function changeFlag(outage: Outage, flag: string | null) {
        const updated = await updateOutageFlag(outage.id, flag)
        setOutages(current => current && {
            ...current,
            data: current.data.map(candidate => candidate.id === updated.id ? updated : candidate),
        })
    }

    return (
        <div>
            <h1>Outages</h1>
            {usingMockApi && <p><em>Showing sample data: the backend is not connected (set VITE_API_URL in frontend/.env.local).</em></p>}
            {units?.error && <p role="alert">Could not load units: {units.error}</p>}

            <div style={columns}>
                <nav aria-label="Units" style={{ ...stickyColumn, width: unitsOpen ? 240 : "auto" }}>
                    <button type="button" onClick={() => setUnitsOpen(open => !open)}
                        aria-expanded={unitsOpen} aria-controls="outage-unit-picker">
                        {unitsOpen ? "« Hide units" : "Units »"}
                    </button>
                    <div id="outage-unit-picker" hidden={!unitsOpen}>
                        {units
                            ? <UnitPicker units={unitList} outageCounts={outageCounts} selectedUnitId={unitId} onSelect={selectUnit} />
                            : <p>Loading units…</p>}
                    </div>
                </nav>

                <main style={{ flex: 1, minWidth: 0 }}>
                    <h2>
                        {unitId ? unitLabel(selectedUnit) : "All units"} · {outages ? listed.length : "…"} outage{listed.length === 1 ? "" : "s"}
                    </h2>
                    <p>
                        <button type="button" onClick={() => { setNotice(""); setAdding(true) }} disabled={!units}>+ Add outage</button>
                        {" "}
                        <label>
                            <input type="checkbox" checked={showPast} onChange={e => setShowPast(e.target.checked)} />
                            Show past outages
                        </label>
                    </p>
                    {notice && <p role="status">{notice}</p>}

                    {!outages && <p>Loading outages…</p>}
                    {outages?.error && <p role="alert">Could not load outages: {outages.error}</p>}
                    {outages && !outages.error && listed.length === 0 && (
                        <p>No {showPast ? "" : "upcoming "}outages{unitId ? " for this unit" : ""}. Click <b>+ Add outage</b> to schedule one.</p>
                    )}
                    {outages && !outages.error && listed.length > 0 && (
                        <OutageList outages={listed} units={unitList} selectedId={selectedId}
                            onSelect={outage => setSelectedId(outage.id)} showUnit={!unitId} />
                    )}
                </main>

                <aside aria-label="Outage details" style={{ ...stickyColumn, width: 300 }}>
                    <OutageDetails outage={selected} unit={unitList.find(unit => unit.id === selected?.unitId)}
                        onChangeFlag={changeFlag} />
                </aside>
            </div>

            {adding && units && (
                <AddOutageDialog units={unitList} defaultUnitId={unitId} onCreated={handleCreated} onClose={() => setAdding(false)} />
            )}
        </div>
    )
}

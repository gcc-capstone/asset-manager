import { useEffect, useRef, useState, type FormEvent } from "react"
import { createOutage, fetchUnitTags } from "../../api/outages"
import { OUTAGE_TYPES, type Outage, type OutageType, type Tag, type Unit } from "../../types/outage"
import UnitOptions from "./UnitOptions"
import { formatDuration } from "./dates"

/** Popup form for a new outage: unit, dates, Major/Minor, description, and which of the unit's tags it covers */
export default function AddOutageModal({ units, initialUnitId, onCreated, onClose }: {
    units: Unit[]
    initialUnitId: string
    /** Called with the outage once the database has saved it */
    onCreated: (outage: Outage) => void
    onClose: () => void
}) {
    const dialog = useRef<HTMLDialogElement>(null)
    const [unitId, setUnitId] = useState(initialUnitId)
    const [start, setStart] = useState("")
    const [end, setEnd] = useState("")
    const [type, setType] = useState<OutageType>("Major")
    const [description, setDescription] = useState("")
    /* Tags on the chosen unit (null while loading) */
    const [tags, setTags] = useState<Tag[] | null>(null)
    const [tagIds, setTagIds] = useState<string[]>([])
    const [error, setError] = useState("")
    const [saving, setSaving] = useState(false)

    useEffect(() => {
        if (!dialog.current?.open) dialog.current?.showModal()
    }, [])

    useEffect(() => {
        if (!unitId) return
        let cancelled = false
        fetchUnitTags(unitId)
            .then(loaded => { if (!cancelled) setTags(loaded) })
            .catch((err: Error) => { if (!cancelled) setError(`Could not load tags: ${err.message}`) })
        return () => { cancelled = true }
    }, [unitId])

    function changeUnit(id: string) {
        setUnitId(id)
        setTags(null)
        setTagIds([])
        setError("")
    }

    function changeStart(date: string) {
        setStart(date)
        if (!end || end < date) setEnd(date)
    }

    function toggleTag(id: string) {
        setTagIds(current => current.includes(id) ? current.filter(tagId => tagId !== id) : [...current, id])
    }

    async function save(event: FormEvent) {
        event.preventDefault()
        if (!unitId) return setError("Pick a unit.")
        if (!start || !end) return setError("Pick a start and end date.")
        if (end < start) return setError("The end date must be on or after the start date.")
        if (!description.trim()) return setError("Add a description of the outage.")
        if (tagIds.length === 0) return setError("Select at least one tag.")

        setError("")
        setSaving(true)
        try {
            onCreated(await createOutage({
                unitId, startDate: start, endDate: end, type, description: description.trim(), tagIds,
            }))
        } catch (err) {
            setError((err as Error).message)
            setSaving(false)
        }
    }

    return (
        <dialog ref={dialog} className="outage-modal" aria-labelledby="add-outage-title" onClose={onClose}>
            <form onSubmit={save} noValidate>
                <header className="outage-row">
                    <h2 id="add-outage-title">Add outage</h2>
                    <button type="button" className="outage-close" aria-label="Close" onClick={onClose}>×</button>
                </header>

                <div className="outage-fields">
                    <label>
                        Unit
                        <select value={unitId} onChange={e => changeUnit(e.target.value)}>
                            <option value="">Pick a unit…</option>
                            <UnitOptions units={units} />
                        </select>
                    </label>

                    <div className="outage-dates">
                        <label>
                            Start date
                            <input type="date" value={start} onChange={e => changeStart(e.target.value)} />
                        </label>
                        <label>
                            End date
                            <input type="date" value={end} min={start} onChange={e => setEnd(e.target.value)} />
                        </label>
                    </div>
                    {start && end >= start && <p className="outage-muted">{formatDuration(start, end)}</p>}

                    <fieldset>
                        <legend>Type</legend>
                        <div className="outage-types">
                            {OUTAGE_TYPES.map(option => (
                                <label key={option}>
                                    <input type="radio" name="outage-type" checked={type === option} onChange={() => setType(option)} />
                                    {option}
                                </label>
                            ))}
                        </div>
                    </fieldset>

                    <label>
                        Description
                        <textarea rows={4} value={description} onChange={e => setDescription(e.target.value)}
                            placeholder="What's being worked on, scope, contractors, notes..." />
                    </label>

                    <fieldset>
                        <legend>Tags · {tagIds.length} of {tags?.length ?? 0} selected · select at least one</legend>
                        <div className="outage-tags">
                            {!unitId && <p className="outage-muted">Pick a unit to see its tags.</p>}
                            {unitId && !tags && !error && <p className="outage-muted">Loading tags…</p>}
                            {tags?.length === 0 && <p className="outage-muted">This unit doesn't have any tags yet.</p>}
                            {tags?.map(tag => (
                                <label key={tag.id}>
                                    <input type="checkbox" checked={tagIds.includes(tag.id)} onChange={() => toggleTag(tag.id)} />
                                    {tag.tagNumber}
                                </label>
                            ))}
                        </div>
                    </fieldset>
                </div>

                <footer>
                    {error && <span className="outage-error" role="alert">{error}</span>}
                    <button type="button" className="outage-button" onClick={onClose}>Cancel</button>
                    <button type="submit" className="outage-button primary" disabled={saving}>
                        {saving ? "Saving…" : "Add outage"}
                    </button>
                </footer>
            </form>
        </dialog>
    )
}

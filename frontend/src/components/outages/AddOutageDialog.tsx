import { useEffect, useState, type FormEvent } from "react"
import { createOutage, fetchUnitTags } from "../../api/outages"
import { OUTAGE_TYPES, type Outage, type OutageType, type Tag, type Unit } from "../../types/outage"
import Dialog from "./Dialog"
import {
    COMMON_INTERVALS_MONTHS, FLAG_MAX_LENGTH, RECURRENCE_HORIZON_YEARS,
    durationDays, formatDate, outageOccurrences, todayString,
} from "./outageUtils"

type TagState = { unitId: string, tags: Tag[], error: string | null }

/**
 * Popup form for a new outage on a unit: dates, Major/Minor, optional repeats, description,
 * optional flag, and which of the unit's tags it covers. A repeating outage is saved as one
 * outage per occurrence.
 */
export default function AddOutageDialog({ units, defaultUnitId, onCreated, onClose }: {
    units: Unit[]
    defaultUnitId: string
    /** Called with every outage that was saved */
    onCreated: (outages: Outage[]) => void
    onClose: () => void
}) {
    const [unitId, setUnitId] = useState(defaultUnitId)
    const [start, setStart] = useState("")
    const [end, setEnd] = useState("")
    const [type, setType] = useState<OutageType>("Major")
    const [repeats, setRepeats] = useState(false)
    const [everyMonths, setEveryMonths] = useState(18)
    const [endsOn, setEndsOn] = useState<"never" | "date">("never")
    const [repeatUntil, setRepeatUntil] = useState("")
    const [description, setDescription] = useState("")
    const [flag, setFlag] = useState("")
    const [tagIds, setTagIds] = useState<string[]>([])
    const [tagSearch, setTagSearch] = useState("")
    const [error, setError] = useState("")
    const [saving, setSaving] = useState(false)

    // Tags for the chosen unit, reloaded when the unit changes
    const [tagState, setTagState] = useState<TagState>({ unitId: "", tags: [], error: null })
    const loadingTags = unitId !== "" && tagState.unitId !== unitId
    const tags = loadingTags ? [] : tagState.tags

    useEffect(() => {
        if (!unitId) return
        let cancelled = false
        fetchUnitTags(unitId)
            .then(result => { if (!cancelled) setTagState({ unitId, tags: result, error: null }) })
            .catch((err: Error) => { if (!cancelled) setTagState({ unitId, tags: [], error: err.message }) })
        return () => { cancelled = true }
    }, [unitId])

    const query = tagSearch.trim().toLowerCase()
    const visibleTags = tags.filter(tag => !query || tag.tagNumber.toLowerCase().includes(query))

    const occurrences = repeats && start && end && end >= start && everyMonths >= 1
        ? outageOccurrences(start, end, everyMonths, endsOn === "date" && repeatUntil ? repeatUntil : null)
        : []

    const plants = [...new Set(units.map(unit => unit.plantName))]

    function changeUnit(id: string) {
        setUnitId(id)
        setTagIds([]) // tags belong to one unit
        setTagSearch("")
    }

    function toggleTag(id: string) {
        setTagIds(current => current.includes(id) ? current.filter(t => t !== id) : [...current, id])
    }

    async function submit(event: FormEvent) {
        event.preventDefault()
        if (!unitId) return setError("Choose a unit.")
        if (!start || !end) return setError("Pick a start and end date.")
        if (end < start) return setError("The end date must be on or after the start date.")
        if (end < todayString()) return setError("That outage has already ended. Only upcoming outages can be added.")
        if (!description.trim()) return setError("Add a description of the outage.")
        const selectedTagIds = tags.map(tag => tag.id).filter(id => tagIds.includes(id))
        if (selectedTagIds.length === 0) return setError("Select at least one tag.")
        if (repeats && (!Number.isInteger(everyMonths) || everyMonths < 1)) return setError("Enter how many months apart the outages are (1 or more).")
        if (repeats && endsOn === "date" && (!repeatUntil || repeatUntil < start)) return setError("Pick an end date for the repeats on or after the first outage.")

        setError("")
        setSaving(true)
        const dates = repeats ? occurrences : [{ start, end }]
        const created: Outage[] = []
        try {
            for (const occurrence of dates) {
                created.push(await createOutage({
                    unitId,
                    startDate: occurrence.start,
                    endDate: occurrence.end,
                    type,
                    description: description.trim(),
                    flag: flag.trim() || null,
                    tagIds: selectedTagIds,
                }))
            }
            onCreated(created)
        } catch (err) {
            const message = err instanceof Error ? err.message : "Could not save the outage."
            if (created.length > 0) {
                // Some occurrences saved before the failure; keep them and say so
                onCreated(created)
                setError(`Saved ${created.length} of ${dates.length} outages, then failed: ${message}`)
            } else {
                setError(message)
            }
            setSaving(false)
        }
    }

    return (
        <Dialog title="Add outage" onClose={onClose}>
            <form onSubmit={submit}>
                <p>
                    <label>
                        Unit
                        <br />
                        <select value={unitId} onChange={e => changeUnit(e.target.value)}>
                            <option value="">Choose a unit…</option>
                            {plants.map(plant => (
                                <optgroup key={plant} label={plant}>
                                    {units.filter(unit => unit.plantName === plant).map(unit => (
                                        <option key={unit.id} value={unit.id}>{unit.name}</option>
                                    ))}
                                </optgroup>
                            ))}
                        </select>
                    </label>
                </p>

                <p>
                    <label>
                        Start date
                        <br />
                        <input type="date" value={start}
                            onChange={e => { setStart(e.target.value); if (!end || end < e.target.value) setEnd(e.target.value) }} />
                    </label>
                    {" "}
                    <label>
                        End date
                        <br />
                        <input type="date" value={end} min={start || undefined} onChange={e => setEnd(e.target.value)} />
                    </label>
                    {start && end && end >= start && <><br />{durationDays(start, end)} days</>}
                </p>

                <fieldset>
                    <legend>Type</legend>
                    {OUTAGE_TYPES.map(option => (
                        <label key={option}>
                            <input type="radio" name="outage-type" checked={type === option} onChange={() => setType(option)} />
                            {option}{" "}
                        </label>
                    ))}
                </fieldset>

                <fieldset>
                    <legend>Repeats</legend>
                    <label>
                        <input type="checkbox" checked={repeats} onChange={e => setRepeats(e.target.checked)} />
                        Repeats
                    </label>
                    {repeats && <>
                        <p>
                            <label>
                                Every{" "}
                                <input type="number" min={1} max={120} step={1} style={{ width: "5em" }}
                                    value={Number.isNaN(everyMonths) ? "" : everyMonths}
                                    onChange={e => setEveryMonths(parseInt(e.target.value, 10))} />
                                {" "}months
                            </label>
                            {" "}
                            <span role="group" aria-label="Common intervals">
                                {COMMON_INTERVALS_MONTHS.map(months => (
                                    <button key={months} type="button" onClick={() => setEveryMonths(months)} aria-pressed={everyMonths === months}>
                                        {months}
                                    </button>
                                ))}
                            </span>
                        </p>
                        <p role="radiogroup" aria-label="Ends">
                            Ends{" "}
                            <label>
                                <input type="radio" name="outage-ends" checked={endsOn === "never"} onChange={() => setEndsOn("never")} />
                                Never
                            </label>
                            {" "}
                            <label>
                                <input type="radio" name="outage-ends" checked={endsOn === "date"} onChange={() => setEndsOn("date")} />
                                On
                            </label>
                            {" "}
                            <input type="date" aria-label="Repeat until" value={repeatUntil}
                                onChange={e => { setRepeatUntil(e.target.value); setEndsOn("date") }} />
                        </p>
                        <p aria-live="polite">
                            {occurrences.length === 0
                                ? "Pick the first outage dates to see when it repeats."
                                : <>
                                    {occurrences.length} outage{occurrences.length === 1 ? "" : "s"}
                                    {endsOn === "never" && ` in the next ${RECURRENCE_HORIZON_YEARS} years`}:{" "}
                                    {occurrences.slice(0, 4).map(o => formatDate(o.start)).join(" · ")}
                                    {occurrences.length > 4 && " …"}
                                </>}
                        </p>
                    </>}
                </fieldset>

                <p>
                    <label>
                        Description
                        <br />
                        <textarea rows={4} cols={50} value={description} onChange={e => setDescription(e.target.value)}
                            placeholder="What's being worked on, scope, contractors, notes..." />
                    </label>
                </p>

                <p>
                    <label>
                        Flag (optional, e.g. Waiting on parts)
                        <br />
                        <input value={flag} maxLength={FLAG_MAX_LENGTH} onChange={e => setFlag(e.target.value)} />
                    </label>
                </p>

                <fieldset>
                    <legend>
                        Tags covered · {tagIds.length} of {tags.length} selected · select at least one
                    </legend>
                    {!unitId && <p>Choose a unit to see its tags.</p>}
                    {loadingTags && <p>Loading tags…</p>}
                    {!loadingTags && tagState.error && <p role="alert">Could not load tags: {tagState.error}</p>}
                    {unitId && !loadingTags && !tagState.error && tags.length === 0 &&
                        <p>This unit doesn't have any tags yet.</p>}
                    {tags.length > 5 && (
                        <p>
                            <label>
                                Search tags{" "}
                                <input type="search" value={tagSearch} onChange={e => setTagSearch(e.target.value)} />
                            </label>
                        </p>
                    )}
                    {visibleTags.map(tag => (
                        <div key={tag.id}>
                            <label>
                                <input type="checkbox" checked={tagIds.includes(tag.id)} onChange={() => toggleTag(tag.id)} />
                                {tag.tagNumber}
                            </label>
                        </div>
                    ))}
                    {tags.length > 0 && visibleTags.length === 0 && <p>No tags match "{tagSearch}".</p>}
                </fieldset>

                {error && <p role="alert">{error}</p>}

                <p>
                    <button type="button" onClick={onClose} disabled={saving}>Cancel</button>
                    {" "}
                    <button type="submit" disabled={saving}>
                        {saving ? "Saving…" : repeats && occurrences.length > 1 ? `Add ${occurrences.length} outages` : "Add outage"}
                    </button>
                </p>
            </form>
        </Dialog>
    )
}

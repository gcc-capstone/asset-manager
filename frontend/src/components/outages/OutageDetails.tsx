import { useState } from "react"
import { FLAG_EDITING_ENABLED } from "../../api/outages"
import type { Outage, Unit } from "../../types/outage"
import FlagDialog from "./FlagDialog"
import { durationDays, formatDate, outageStatus, unitLabel } from "./outageUtils"

/** Everything about the selected outage, plus adding, editing or removing its flag */
export default function OutageDetails({ outage, unit, onChangeFlag }: {
    outage: Outage | null
    unit: Unit | undefined
    /** Saves a new flag (null removes it); throws if the save fails */
    onChangeFlag: (outage: Outage, flag: string | null) => Promise<void>
}) {
    const [flagging, setFlagging] = useState(false)

    if (!outage) {
        return (
            <div>
                <h2>Outage details</h2>
                <p>Select an outage to see its details.</p>
            </div>
        )
    }

    return (
        <div>
            <h2>Outage details</h2>
            <dl>
                <dt>Unit</dt>
                <dd>{unitLabel(unit)}</dd>

                <dt>Dates</dt>
                <dd>{formatDate(outage.startDate)} – {formatDate(outage.endDate)}</dd>

                <dt>Length</dt>
                <dd>{durationDays(outage.startDate, outage.endDate)} days</dd>

                <dt>Status</dt>
                <dd>{outageStatus(outage.startDate, outage.endDate)}</dd>

                <dt>Type</dt>
                <dd>{outage.type}</dd>

                <dt>Flag</dt>
                <dd>
                    {outage.flag ?? "None"}
                    {" "}
                    {FLAG_EDITING_ENABLED
                        ? <button type="button" onClick={() => setFlagging(true)}>{outage.flag ? "Edit flag" : "Add flag"}</button>
                        : <><br /><small>Flags can be set when adding an outage. Editing them isn't available yet.</small></>}
                </dd>

                <dt>Description</dt>
                <dd style={{ whiteSpace: "pre-line" }}>{outage.description}</dd>

                <dt>Tags covered ({outage.tags.length})</dt>
                <dd>
                    {outage.tags.length === 0
                        ? "None"
                        : <ul>{outage.tags.map(tag => <li key={tag.id}>{tag.tagNumber}</li>)}</ul>}
                </dd>
            </dl>

            {flagging && (
                <FlagDialog
                    initial={outage.flag}
                    onClose={() => setFlagging(false)}
                    onSave={async flag => {
                        await onChangeFlag(outage, flag)
                        setFlagging(false)
                    }} />
            )}
        </div>
    )
}

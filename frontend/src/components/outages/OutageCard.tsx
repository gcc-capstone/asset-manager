import type { Outage } from "../../types/outage"
import { formatDate, formatDuration, todayString } from "./dates"

/** One outage: dates, type, unit, description and the tags it covers */
export default function OutageCard({ outage }: { outage: Outage }) {
    const today = todayString()
    const status = outage.endDate < today ? " · ended" : outage.startDate <= today ? " · in progress" : ""

    return (
        <article className="outage-card">
            <div className="outage-row">
                <div>
                    <h3>{formatDate(outage.startDate)} – {formatDate(outage.endDate)}</h3>
                    <p className="outage-muted">{formatDuration(outage.startDate, outage.endDate)}{status}</p>
                </div>
                <div className="outage-pills">
                    {outage.flag && <span className="outage-pill outage-flag">{outage.flag}</span>}
                    <span className="outage-pill">
                        <span className={`outage-dot ${outage.type.toLowerCase()}`} aria-hidden="true" />
                        {outage.type}
                    </span>
                </div>
            </div>

            <p className="outage-muted">{outage.plantName} · {outage.unitName}</p>
            <p className="outage-description">{outage.description}</p>

            <div className="outage-pills">
                <span className="outage-muted">Tags</span>
                {outage.tags.length === 0 && <span className="outage-muted">· none</span>}
                {outage.tags.map(tag => <span key={tag.id} className="outage-pill">{tag.tagNumber}</span>)}
            </div>
        </article>
    )
}

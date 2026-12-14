import { useState, type FormEvent } from "react"
import Dialog from "./Dialog"
import { FLAG_MAX_LENGTH } from "./outageUtils"

/**
 * Popup to flag an outage with a short note (e.g. "Waiting on parts"), change the flag, or remove it.
 * onSave gets the new text, or null to remove the flag. It may throw; the error is shown here.
 */
export default function FlagDialog({ initial, onSave, onClose }: {
    initial: string | null
    onSave: (flag: string | null) => Promise<void>
    onClose: () => void
}) {
    const [text, setText] = useState(initial ?? "")
    const [error, setError] = useState("")
    const [saving, setSaving] = useState(false)

    async function save(flag: string | null) {
        setSaving(true)
        setError("")
        try {
            await onSave(flag)
        } catch (err) {
            setError(err instanceof Error ? err.message : "Could not save the flag.")
            setSaving(false)
        }
    }

    function submit(event: FormEvent) {
        event.preventDefault()
        if (!text.trim()) return setError("Type a note for the flag, or use Remove flag.")
        void save(text.trim())
    }

    return (
        <Dialog title={initial ? "Edit flag" : "Flag outage"} onClose={onClose}>
            <form onSubmit={submit}>
                <p>
                    <label>
                        Flag text
                        <br />
                        <input value={text} maxLength={FLAG_MAX_LENGTH} autoFocus placeholder="e.g. Waiting on parts"
                            onChange={e => { setText(e.target.value); setError("") }} />
                    </label>
                    {" "}{text.length}/{FLAG_MAX_LENGTH}
                </p>
                {error && <p role="alert">{error}</p>}
                <p>
                    {initial && <button type="button" onClick={() => void save(null)} disabled={saving}>Remove flag</button>}
                    {" "}<button type="button" onClick={onClose} disabled={saving}>Cancel</button>
                    {" "}<button type="submit" disabled={saving}>{saving ? "Saving…" : "Save flag"}</button>
                </p>
            </form>
        </Dialog>
    )
}

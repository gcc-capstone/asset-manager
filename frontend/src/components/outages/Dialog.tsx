import { useEffect, useId, useRef, type ReactNode } from "react"

/** A modal popup using the browser's built-in <dialog>. Escape or onClose closes it. */
export default function Dialog({ title, onClose, children }: {
    title: string
    onClose: () => void
    children: ReactNode
}) {
    const ref = useRef<HTMLDialogElement>(null)
    const titleId = useId()

    useEffect(() => {
        const dialog = ref.current
        if (dialog && !dialog.open) dialog.showModal()
        return () => dialog?.close()
    }, [])

    return (
        <dialog ref={ref} aria-labelledby={titleId} onCancel={e => { e.preventDefault(); onClose() }}>
            <h2 id={titleId}>{title}</h2>
            {children}
        </dialog>
    )
}

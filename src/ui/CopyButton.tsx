import { useEffect, useState } from 'react'

interface Props {
  label: string
  text: () => string
  className?: string
}

/** Copies some text and shows exactly what was copied. If copying is blocked, the text can still be selected. */
export function CopyButton({ label, text, className }: Props) {
  const [done, setDone] = useState<{ text: string; copied: boolean } | null>(null)
  useEffect(() => {
    if (!done) return
    const timer = setTimeout(() => setDone(null), 12_000)
    return () => clearTimeout(timer)
  }, [done])

  const copy = async () => {
    const t = text()
    let copied = false
    try {
      await navigator.clipboard.writeText(t)
      copied = true
    } catch {
      // The text remains selectable if clipboard access is unavailable.
    }
    setDone({ text: t, copied })
  }
  return (
    <>
      <button type="button" className={className} onClick={() => void copy()}>
        {label}
      </button>
      {done && (
        <div className="toast" role="status">
          <b>{done.copied ? 'Copied' : 'Copy this text'}</b>
          <p>{done.text}</p>
          <button type="button" onClick={() => setDone(null)}>
            Close
          </button>
        </div>
      )}
    </>
  )
}

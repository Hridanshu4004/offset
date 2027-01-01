import { useState } from 'react'
import { driverMessage } from '../engine/explain'
import type { Solution } from '../engine/types'
import { copyText } from './CopyButton'
import { useDialog } from './hooks'

export function DriverMessage({ solution, primary = false }: { solution: Solution; primary?: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className={primary ? 'primary' : undefined} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        Driver message
      </button>
      {open && <MessagePreview text={driverMessage(solution)} onClose={() => setOpen(false)} />}
    </>
  )
}

function MessagePreview({ text, onClose }: { text: string; onClose: () => void }) {
  const dialog = useDialog()
  const [copied, setCopied] = useState<boolean | null>(null)
  return (
    <dialog ref={dialog} className="review message" aria-labelledby="message-title" onCancel={onClose}>
      <header>
        <h3 id="message-title">Driver message</h3>
      </header>
      <div className="scroll">
        <p className="message-text" tabIndex={0}>
          {text}
        </p>
        <p role="status" className="note">
          {copied === null
            ? 'Review the message before copying it.'
            : copied
              ? 'Copied to clipboard.'
              : 'Select the text above to copy it manually.'}
        </p>
      </div>
      <footer>
        <button onClick={onClose}>Close</button>
        <button className="main" onClick={async () => setCopied(await copyText(text))}>
          Copy message
        </button>
      </footer>
    </dialog>
  )
}

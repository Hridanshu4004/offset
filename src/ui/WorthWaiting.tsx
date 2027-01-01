import { useState } from 'react'
import { explainWaiting } from '../engine/explain'
import { whenToLook } from '../engine/waiting'

const FIELDS = [
  ['wrongDelivery', 'Wrong case delivered'],
  ['recall', 'Turning the van around'],
  ['look', 'Stopping to look'],
] as const

/** Costs are the manager's to give. The chance of a wrong case is never assumed. */
export function WorthWaiting() {
  const [costs, setCosts] = useState({ wrongDelivery: '120', recall: '40', look: '5' })
  const value = (s: string) => (s.trim() ? Number(s) : NaN)
  let answer: string
  try {
    answer = explainWaiting(
      whenToLook({ wrongDelivery: value(costs.wrongDelivery), recall: value(costs.recall), look: value(costs.look) }),
    )
  } catch (e) {
    answer = (e as Error).message
  }
  return (
    <details className="waiting">
      <summary>Is it worth waiting to look?</summary>
      <p className="note">Example costs in minutes lost. Change them to yours, in any one unit.</p>
      {FIELDS.map(([key, label]) => (
        <label key={key}>
          {label}
          <input inputMode="decimal" value={costs[key]} onChange={(e) => setCosts({ ...costs, [key]: e.target.value })} />
        </label>
      ))}
      <p role="status">{answer}</p>
    </details>
  )
}

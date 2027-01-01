import { useMemo, useState } from 'react'
import { afterCheck, type WhatIf } from '../engine/nextCheck'
import { MAX_CASES, MIN_CASES, solve } from '../engine/solve'
import { addCase, ownScene, removeCase, toHash, type OwnForm } from '../scenes/own'
import { CaseView } from './CaseView'
import { CopyButton } from './CopyButton'

interface Props {
  form: OwnForm
  onForm: (next: OwnForm) => void
  onReset: () => void
}

export function TryYourOwn({ form, onForm: setForm, onReset: reset }: Props) {
  const [whatIf, setWhatIf] = useState<WhatIf | null>(null)
  // A what-if belongs to the numbers it was tried on, so any edit ends it.
  const onForm = (next: OwnForm) => {
    setWhatIf(null)
    setForm(next)
  }
  const onReset = () => {
    setWhatIf(null)
    setPicked(-Infinity)
    reset()
  }
  const { scene, errors } = useMemo(() => ownScene(form), [form])
  const solution = useMemo(
    () => (scene ? solve(whatIf ? afterCheck(scene, whatIf) : scene) : null),
    [scene, whatIf],
  )
  // The chart keeps the full offset range, but a marking seen in a van applies at every offset.
  const start = useMemo(
    () => (scene && solution ? solve({ ...scene, sightings: solution.scene.sightings }) : null),
    [scene, solution],
  )
  const [picked, setPicked] = useState(-Infinity)
  const range = scene?.offset.value
  const offset = range ? Math.min(range.max, Math.max(range.min, picked)) : 0

  const setCase = (i: number, change: Partial<OwnForm['cases'][number]>) =>
    onForm({ ...form, cases: form.cases.map((c, j) => (i === j ? { ...c, ...change } : c)) })
  const setVan = (i: number, change: Partial<OwnForm['vans'][number]>) =>
    onForm({ ...form, vans: form.vans.map((v, j) => (i === j ? { ...v, ...change } : v)) })
  const limits = (key: 'offset' | 'trip', title: string) => (
    <fieldset className="limits">
      <legend>{title}</legend>
      {(['min', 'max'] as const).map((end) => (
        <label key={end}>
          {end === 'min' ? 'from' : 'to'}
          <input
            aria-label={`${title} ${end}`}
            inputMode="numeric"
            value={form[key][end]}
            onChange={(e) => onForm({ ...form, [key]: { ...form[key], [end]: e.target.value } })}
          />
        </label>
      ))}
      <span>s</span>
    </fieldset>
  )

  return (
    <main className="own-columns">
      {!solution && (
        <section className="verdict invalid" aria-live="polite">
          <h2>No verdict yet</h2>
          <div>
            <p className="reason">Something typed in needs fixing first.</p>
            <ul>
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </div>
        </section>
      )}
      <section className="own" aria-labelledby="own-h">
        <h2 id="own-h">Try your own</h2>
        <p className="note">Change a time or marking to see the verdict update.</p>
        <div className="own-rows">
          <b>Case marking</b>
          <b>Left the desk</b>
          {form.cases.map((c, i) => (
            <div key={i} className="own-row">
              <input
                aria-label={`Case ${i + 1} marking`}
                maxLength={16}
                value={c.marking}
                onChange={(e) => setCase(i, { marking: e.target.value })}
              />
              <input
                aria-label={`Case ${i + 1} left the desk at`}
                value={c.left}
                onChange={(e) => setCase(i, { left: e.target.value })}
              />
            </div>
          ))}
          <b>Van</b>
          <b>Reached the dock</b>
          {form.vans.map((v, i) => (
            <div key={i} className="own-row">
              <input
                aria-label={`Van ${i + 1} name`}
                maxLength={16}
                value={v.name}
                onChange={(e) => setVan(i, { name: e.target.value })}
              />
              <input
                aria-label={`Van ${i + 1}: case reached the dock at`}
                value={v.reached}
                onChange={(e) => setVan(i, { reached: e.target.value })}
              />
            </div>
          ))}
        </div>
        <div className="own-buttons">
          <button type="button" disabled={form.cases.length >= MAX_CASES} onClick={() => onForm(addCase(form))}>
            Add a case
          </button>
          <button type="button" disabled={form.cases.length <= MIN_CASES} onClick={() => onForm(removeCase(form))}>
            Remove last
          </button>
        </div>
        {limits('offset', 'Dock clock is ahead by')}
        {limits('trip', 'Each trip takes')}
        <fieldset className="limits">
          <legend>The question</legend>
          <label>
            Does
            <select value={form.needVan} onChange={(e) => onForm({ ...form, needVan: Number(e.target.value) })}>
              {form.vans.map((v, i) => (
                <option key={i} value={i}>
                  {v.name || `van ${i + 1}`}
                </option>
              ))}
            </select>
          </label>
          <label>
            have
            <select value={form.needCase} onChange={(e) => onForm({ ...form, needCase: Number(e.target.value) })}>
              {form.cases.map((c, i) => (
                <option key={i} value={i}>
                  {c.marking || `case ${i + 1}`}
                </option>
              ))}
            </select>
          </label>
        </fieldset>
        <div className="share">
          <CopyButton
            className="link"
            label="Copy share link"
            text={() => `${location.origin}${location.pathname}${toHash(form)}`}
          />
          <button type="button" className="link" onClick={onReset}>
            Reset to main case
          </button>
        </div>
      </section>
      {solution && start && (
        <CaseView
          start={start}
          solution={solution}
          whatIf={whatIf}
          offset={offset}
          onOffset={setPicked}
          onUndo={() => setWhatIf(null)}
          onTry={(next) => {
            if (next.check.kind === 'exact_offset') setPicked(Number(next.key))
            setWhatIf(next)
          }}
        />
      )}
    </main>
  )
}

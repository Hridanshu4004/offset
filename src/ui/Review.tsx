import { useDialog } from './hooks'
import { useEffect, useState, type ReactNode } from 'react'
import { liveModel, readWithAI, toDataUrl } from '../readings/client'
import {
  buildScene,
  caseIdOf,
  claimsFromNote,
  originLabel,
  stillProblems,
  vanIdOf,
  withFlashReading,
  withRecording,
  withStillReading,
  type Camera,
  type ClaimRow,
  type Draft,
  type FlashRow,
  type Origin,
  type StillRow,
} from '../readings/draft'
import { recordings } from '../readings/recorded'
import { IMAGE_TYPES, MAX_NOTE_CHARS, NOT_VISIBLE } from '../readings/schema'
import type { SceneFile } from '../scenes'

const recorded = recordings[0]
const message = (e: unknown) => (e instanceof Error ? e.message : 'The reading failed.')

interface Props {
  base: SceneFile
  start: Draft
  onConfirm: (next: { file: SceneFile; draft: Draft }) => void
  onClose: () => void
}

/** Every reading, editable, before any of it reaches the solver. */
export function Review({ base, start, onConfirm, onClose }: Props) {
  const dialog = useDialog()
  // Open on the recorded AI reading when nothing better is there yet. It still needs confirming.
  const untouched = start.stills.every((s) => s.origin.kind === 'hand' && !s.edited)
  const [draft, setDraft] = useState(() => (recorded && untouched ? withRecording(base, start, recorded) : start))
  const hasPeople = base.steps.some((s) => s.claims)
  const [model, setModel] = useState<string | null | undefined>(undefined)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<Record<string, string>>({})

  useEffect(() => {
    void liveModel().then(setModel)
  }, [])

  const setStill = (id: string, change: (row: StillRow) => StillRow) =>
    setDraft((d) => ({ ...d, stills: d.stills.map((s) => (s.id === id ? change(s) : s)) }))
  const setClaim = (i: number, change: Partial<ClaimRow>) =>
    setDraft((d) => ({
      ...d,
      claims: d.claims.map((c, j) => (j === i ? { ...c, ...change, edited: true } : c)),
    }))
  const setFlash = (camera: 'desk' | 'dock', change: (row: FlashRow) => FlashRow) =>
    setDraft((d) => ({ ...d, flash: { ...d.flash, [camera]: change(d.flash[camera]) } }))

  /** Runs one reading. A failure is shown next to its own row and leaves that row as it was. */
  const attempt = async (id: string, run: () => Promise<void>) => {
    setFailed(({ [id]: _, ...rest }) => rest)
    try {
      await run()
    } catch (e) {
      setFailed((f) => ({ ...f, [id]: `${message(e)} The values below were not changed.` }))
    }
  }
  const whileBusy = async (run: () => Promise<unknown>) => {
    setBusy(true)
    await run()
    setBusy(false)
  }

  // One request per photo, so the model cannot carry a marking from a desk photo to a dock photo.
  const readPhotos = () =>
    whileBusy(() =>
      Promise.all(
        draft.stills.map((s) =>
          attempt(s.id, async () => {
            const image = await toDataUrl(await (await fetch(s.src)).blob())
            const r = await readWithAI('still', { image })
            setStill(s.id, (row) => withStillReading(row, r.reading, { kind: 'live', model: r.model }))
          }),
        ),
      ),
    )
  const readNote = () =>
    whileBusy(() =>
      attempt('note', async () => {
        const r = await readWithAI('note', { text: draft.note })
        const origin: Origin = { kind: 'live', model: r.model }
        setDraft((d) => ({ ...d, claims: claimsFromNote(base, d, r.reading, origin) }))
      }),
    )
  const readFlash = (camera: 'desk' | 'dock', file: File) =>
    whileBusy(() =>
      attempt(`flash-${camera}`, async () => {
        const r = await readWithAI('flash', { image: await toDataUrl(file) })
        if (!r.reading.flashVisible) throw new Error('The AI did not see a flash in this photo.')
        if (r.reading.camera !== camera) {
          throw new Error(`The AI read this as a ${r.reading.camera} camera photo, not ${camera}.`)
        }
        setFlash(camera, () => withFlashReading(r.reading, { kind: 'live', model: r.model }))
      }),
    )
  const replay = () => {
    if (!recorded) return
    setFailed({})
    setDraft((d) => withRecording(base, d, recorded))
  }

  const built = buildScene(base, draft)
  const caseIds = [...new Set(draft.stills.filter((s) => s.camera === 'desk').map(caseIdOf))].filter(Boolean)
  const vanIds = [...new Set(draft.stills.filter((s) => s.camera === 'dock').map(vanIdOf))].filter(Boolean)

  return (
    <dialog ref={dialog} className="review readings" aria-labelledby="review-h" onCancel={onClose}>
      <header>
        <h2 id="review-h">Check the readings</h2>
        <p>
          {draft.stills.some((s) => s.origin.kind !== 'hand') ? 'AI suggested these readings. ' : ''}
          Check each photo and correct any mistakes. Only confirmed readings reach the solver.
        </p>
      </header>
      <div className="scroll">
        <div className="actions">
          {model && (
            <button type="button" disabled={busy} onClick={() => void readPhotos()}>
              Read photos with AI
            </button>
          )}
          {recorded && (
            <button type="button" disabled={busy} onClick={replay}>
              Replay recorded AI reading
            </button>
          )}
          <span role="status">
            {busy
              ? 'Reading…'
              : model === undefined
                ? 'Checking whether AI reading is available…'
                : model
                  ? `Live reading uses ${model}.`
                  : recorded
                    ? `Live AI reading is off here. You can replay the reading recorded on ${recorded.recordedAt.slice(0, 10)}.`
                    : 'Live AI reading is off here and none has been recorded. Type or correct the values by hand.'}
          </span>
        </div>
        <fieldset disabled={busy}>
          <legend className="sr">Readings</legend>
          <ul className="photos">
            {draft.stills.map((s, i) => {
              const edit = (change: Partial<StillRow>) => setStill(s.id, (r) => ({ ...r, ...change, edited: true }))
              const problems = stillProblems(s)
              // The validator returns messages for the whole photo. Keep its wording at the relevant field.
              const error = (field: 'camera' | 'time' | 'marking' | 'van') => {
                const match = problems.find((p) => {
                  if (p.startsWith('Choose')) return field === 'camera'
                  if (p.startsWith('Enter the time')) return field === 'time'
                  if (p.startsWith('Enter the van')) return field === 'van'
                  return field === 'marking'
                })
                const group = built.errors.find((p) => {
                  if (field === 'camera') return p.includes('Each case needs')
                  if (field === 'marking' && s.camera === 'desk')
                    return p.includes('same marking') || p.startsWith('No desk')
                  if (field === 'van' && s.camera === 'dock')
                    return p.includes('same van') || p.startsWith('No dock')
                  return false
                })
                return match ?? group
              }
              const validation = (field: Parameters<typeof error>[0]) => ({
                'aria-invalid': !!error(field),
                'aria-describedby': error(field) ? `photo-${i}-${field}` : undefined,
              })
              return (
                <li key={s.id} className={problems.length ? 'bad' : ''}>
                  <img src={s.src} alt={`Photo ${i + 1}, to compare with the values below`} />
                  <small>{originLabel(s)}</small>
                  {s.camera === 'dock' && <b className="dock-note">Dock camera · marking not visible</b>}
                  <Problem text={failed[s.id]} />
                  <Field label="Camera">
                    <select
                      {...validation('camera')}
                      value={s.camera}
                      onChange={(e) => edit({ camera: e.target.value as Camera })}
                    >
                      <option value="desk">A, desk</option>
                      <option value="dock">B, dock</option>
                      {s.camera === 'unknown' && <option value="unknown">not known</option>}
                    </select>
                  </Field>
                  <Problem id={`photo-${i}-camera`} text={error('camera')} />
                  <Field label="Time">
                    <input
                      {...validation('time')}
                      value={s.time}
                      onChange={(e) => edit({ time: e.target.value })}
                    />
                  </Field>
                  <Problem id={`photo-${i}-time`} text={error('time')} />
                  <Field label="Marking">
                    <input
                      {...validation('marking')}
                      list="markings"
                      value={s.marking}
                      onChange={(e) => edit({ marking: e.target.value })}
                    />
                  </Field>
                  <Problem id={`photo-${i}-marking`} text={error('marking')} />
                  {s.camera === 'dock' && (
                    <Field label="Van">
                      <input {...validation('van')} value={s.van} onChange={(e) => edit({ van: e.target.value })} />
                    </Field>
                  )}
                  <Problem id={`photo-${i}-van`} text={error('van')} />
                  {s.cannotSee.length > 0 && (
                    <p className="unseen">AI says it cannot see: {s.cannotSee.join('; ')}</p>
                  )}
                </li>
              )
            })}
          </ul>
          <datalist id="markings">
            {base.scene.departures.map((d) => (
              <option key={d.caseId} value={d.label} />
            ))}
            <option value={NOT_VISIBLE} />
          </datalist>

          {hasPeople && (
            <section>
              <h3>What people said</h3>
              <p className="note">A statement is compared with the result. It never removes a route.</p>
              <div className="say">
                <Field label="Note">
                  <textarea
                    rows={2}
                    maxLength={MAX_NOTE_CHARS}
                    value={draft.note}
                    onChange={(e) => setDraft({ ...draft, note: e.target.value })}
                  />
                </Field>
                {model && (
                  <button type="button" disabled={!draft.note.trim()} onClick={() => void readNote()}>
                    Read note with AI
                  </button>
                )}
                <button
                  type="button"
                  disabled={!draft.note.trim()}
                  onClick={() =>
                    setDraft({
                      ...draft,
                      claims: [
                        ...draft.claims,
                        {
                          origin: { kind: 'hand' },
                          edited: false,
                          quote: draft.note.trim(),
                          speaker: 'the volunteer',
                          certainty: '',
                          caseId: '',
                          vanId: '',
                        },
                      ],
                    })
                  }
                >
                  Add claim by hand
                </button>
              </div>
              <Problem text={failed.note} />
              <Problem text={built.errors.find((e) => e.includes('claim'))} />
              {draft.claims.length === 0 && <p>No claims. The volunteer step will not be shown.</p>}
              {draft.claims.map((c, i) => (
                <div key={i} className="claim">
                  <Field label="Words used">
                    <input value={c.quote} onChange={(e) => setClaim(i, { quote: e.target.value })} />
                  </Field>
                  <Field label="Who">
                    <input value={c.speaker} onChange={(e) => setClaim(i, { speaker: e.target.value })} />
                  </Field>
                  <Field label="How sure">
                    <input
                      value={c.certainty}
                      placeholder="no hedge"
                      onChange={(e) => setClaim(i, { certainty: e.target.value })}
                    />
                  </Field>
                  <Pick
                    label="Case"
                    value={c.caseId}
                    options={caseIds}
                    onPick={(caseId) => setClaim(i, { caseId })}
                  />
                  <Pick label="Van" value={c.vanId} options={vanIds} onPick={(vanId) => setClaim(i, { vanId })} />
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, claims: draft.claims.filter((_, j) => j !== i) })}
                  >
                    Remove
                  </button>
                  <small>{originLabel(c)}</small>
                </div>
              ))}
            </section>
          )}

          <details>
            <summary>Add photos of the same flash on both cameras (optional)</summary>
            <p className="note">
              If the clock is blurred, give the earliest and latest time it could show. The offset is worked out
              from these times and added as its own evidence step.
            </p>
            {(['desk', 'dock'] as const).map((camera) => {
              const row = draft.flash[camera]
              const edit = (change: Partial<FlashRow>) =>
                setFlash(camera, (r) => ({ ...r, ...change, edited: true }))
              return (
                <div key={camera} className="claim">
                  <b>{camera === 'desk' ? 'Camera A, desk' : 'Camera B, dock'}</b>
                  {model && (
                    <Field label="Photo to read with AI">
                      <input
                        type="file"
                        accept={IMAGE_TYPES.join()}
                        onChange={(e) => {
                          const file = e.target.files?.[0]
                          if (file) void readFlash(camera, file)
                        }}
                      />
                    </Field>
                  )}
                  <Field label="Earliest">
                    <input
                      value={row.earliest}
                      placeholder="HH:MM:SS"
                      onChange={(e) => edit({ earliest: e.target.value })}
                    />
                  </Field>
                  <Field label="Latest">
                    <input
                      value={row.latest}
                      placeholder="HH:MM:SS"
                      onChange={(e) => edit({ latest: e.target.value })}
                    />
                  </Field>
                  <small>{row.earliest || row.latest ? originLabel(row) : 'not used'}</small>
                  <Problem text={failed[`flash-${camera}`]} />
                </div>
              )
            })}
            <Problem text={built.errors.find((e) => e.toLowerCase().includes('flash'))} />
          </details>
        </fieldset>
      </div>

      <footer>
        <ul role="status">
          {built.errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
        <button type="button" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="main"
          disabled={busy || !built.file}
          onClick={() => built.file && onConfirm({ file: built.file, draft })}
        >
          Confirm readings
        </button>
      </footer>
    </dialog>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  )
}

function Problem({ text, id }: { text: string | undefined; id?: string }) {
  return text ? (
    <p id={id} className="problem" role="alert">
      {text}
    </p>
  ) : null
}

interface PickProps {
  label: string
  value: string
  options: string[]
  onPick: (id: string) => void
}

function Pick({ label, value, options, onPick }: PickProps) {
  return (
    <Field label={label}>
      <select value={options.includes(value) ? value : ''} onChange={(e) => onPick(e.target.value)}>
        <option value="">choose</option>
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </Field>
  )
}

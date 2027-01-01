import { useMemo, useState } from 'react'
import { solve } from '../engine/solve'
import { caseIdOf, handDraft, originSummary, vanIdOf, type Draft } from '../readings/draft'
import { STILLS } from '../readings/stills'
import { mainCase, sceneAtStep, secondVenue, type SceneFile } from '../scenes'
import { formFrom } from '../scenes/own'
import { Corridor } from './Corridor'
import { Evidence } from './Evidence'
import { Findings } from './Findings'
import { Review } from './Review'
import { Steps } from './Steps'
import { TryYourOwn } from './TryYourOwn'
import { VerdictBar } from './VerdictBar'

type Key = 'main' | 'second'
type Tab = Key | 'own'
const LABELS: Record<Tab, string> = { main: 'Main case', second: 'Second venue', own: 'Try your own' }

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

export function App() {
  const [key, setKey] = useState<Key>('main')
  const [trying, setTrying] = useState(false)
  const [form, setForm] = useState(() => formFrom(mainCase.scene))
  const [stepId, setStepId] = useState('cameras')
  const [offset, setOffset] = useState(mainCase.scene.offset.value.min)
  // Only confirmed readings live here. The review screen keeps its own draft.
  const [confirmed, setConfirmed] = useState(() => ({ file: mainCase, draft: handDraft(mainCase, STILLS) }))
  const [reviewing, setReviewing] = useState(false)

  const fileFor = (k: Key) => (k === 'main' ? confirmed.file : secondVenue)
  const file = fileFor(key)
  const photos = useMemo(
    () =>
      Object.fromEntries(
        confirmed.draft.stills.map((s) => [s.camera === 'desk' ? caseIdOf(s) : vanIdOf(s), s.src]),
      ),
    [confirmed],
  )
  const solution = useMemo(() => solve(sceneAtStep(file, stepId)), [file, stepId])
  // The slider covers the original range, so it can show offsets later evidence excludes.
  const start = useMemo(() => solve(file.scene), [file])

  const pickStep = (id: string) => {
    const { min, max } = sceneAtStep(file, id).offset.value
    setStepId(id)
    setOffset((o) => clamp(o, min, max))
  }
  const pickTab = (next: Tab) => {
    setTrying(next === 'own')
    if (next === 'own' || next === key) return
    const { scene, steps } = fileFor(next)
    setKey(next)
    setStepId(steps[0]!.id)
    setOffset(scene.offset.value.min)
  }
  const confirm = (next: { file: SceneFile; draft: Draft }) => {
    setConfirmed(next)
    setReviewing(false)
    // A step can disappear, for example when its only claim was removed.
    const step = next.file.steps.find((s) => s.id === stepId) ?? next.file.steps[0]!
    const { min, max } = sceneAtStep(next.file, step.id).offset.value
    setStepId(step.id)
    setOffset((o) => clamp(o, min, max))
  }

  return (
    <div className="page">
      <header className="top">
        <h1>Offset</h1>
        <p>Which van took the case?</p>
        <div className="switch" role="group" aria-label="Case">
          {(['main', 'second', 'own'] as const).map((k) => (
            <button key={k} type="button" aria-pressed={k === (trying ? 'own' : key)} onClick={() => pickTab(k)}>
              {LABELS[k]}
            </button>
          ))}
        </div>
      </header>
      {trying ? (
        <TryYourOwn form={form} onForm={setForm} onReset={() => setForm(formFrom(mainCase.scene))} />
      ) : (
        <main>
          <VerdictBar solution={solution} />
          <Steps file={file} current={stepId} onPick={pickStep} />
          <div className="columns">
            <Corridor start={start} solution={solution} offset={offset} onOffset={setOffset} />
            <Evidence
              solution={solution}
              photos={key === 'main' ? photos : {}}
              origin={
                key === 'main'
                  ? originSummary(confirmed.draft)
                  : 'Our own fictional example, so there are no photos.'
              }
              onReview={key === 'main' ? () => setReviewing(true) : undefined}
            />
            <Findings solution={solution} />
          </div>
        </main>
      )}
      {reviewing && (
        <Review
          base={mainCase}
          start={confirmed.draft}
          onConfirm={confirm}
          onClose={() => setReviewing(false)}
        />
      )}
    </div>
  )
}

import { useMemo, useState } from 'react'
import { afterCheck, type WhatIf } from '../engine/nextCheck'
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
import { TOUR } from './tourStops'
import { Tour } from './Tour'
import { TryYourOwn } from './TryYourOwn'
import { VerdictBar } from './VerdictBar'
import { Working } from './Working'

type Key = 'main' | 'second'
type Tab = Key | 'own'
const LABELS: Record<Tab, string> = { main: 'Main case', second: 'Second venue', own: 'Try your own' }

const original = { file: mainCase, draft: handDraft(mainCase, STILLS) }

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

export function App() {
  const [key, setKey] = useState<Key>('main')
  const [trying, setTrying] = useState(false)
  const [form, setForm] = useState(() => formFrom(mainCase.scene))
  const [stepId, setStepId] = useState('cameras')
  const [offset, setOffset] = useState(mainCase.scene.offset.value.min)
  // Only confirmed readings live here. The review screen keeps its own draft.
  const [confirmed, setConfirmed] = useState(original)
  const [whatIf, setWhatIf] = useState<WhatIf | null>(null)
  const [working, setWorking] = useState(false)
  const [tour, setTour] = useState<number | null>(null)
  const [reviewing, setReviewing] = useState(false)

  // The walkthrough always uses the official readings, whatever was edited.
  const shown = tour === null ? confirmed : original
  const fileFor = (k: Key) => (k === 'main' ? shown.file : secondVenue)
  const file = fileFor(key)
  const photos = useMemo(
    () =>
      Object.fromEntries(
        shown.draft.stills.map((s) => [s.camera === 'desk' ? caseIdOf(s) : vanIdOf(s), s.src]),
      ),
    [shown],
  )
  const solution = useMemo(() => {
    const scene = sceneAtStep(file, stepId)
    return solve(whatIf ? afterCheck(scene, whatIf) : scene)
  }, [file, stepId, whatIf])
  // The slider covers the original range, so it can show offsets later evidence excludes.
  // A marking seen in a van applies at every offset.
  const start = useMemo(
    () => solve({ ...file.scene, sightings: solution.scene.sightings }),
    [file, solution],
  )

  const pickStep = (id: string) => {
    const { min, max } = sceneAtStep(file, id).offset.value
    setStepId(id)
    setWhatIf(null)
    setOffset((o) => clamp(o, min, max))
  }
  const tryOut = (next: WhatIf) => {
    setWhatIf(next)
    if (next.check.kind === 'exact_offset') setOffset(Number(next.key))
  }
  const goTo = (at: number) => {
    const stop = TOUR[at]!
    setTour(at)
    setTrying(false)
    setKey(stop.scene)
    setStepId(stop.stepId)
    setOffset(stop.offset)
    setWhatIf(stop.whatIf ?? null)
  }
  const endTour = () => {
    setTour(null)
    setKey('main')
    setStepId(confirmed.file.steps[0]!.id)
    setOffset(confirmed.file.scene.offset.value.min)
    setWhatIf(null)
  }
  const pickTab = (next: Tab) => {
    setTrying(next === 'own')
    setWhatIf(null)
    if (next === 'own' || next === key) return
    const { scene, steps } = fileFor(next)
    setKey(next)
    setStepId(steps[0]!.id)
    setOffset(scene.offset.value.min)
  }
  const confirm = (next: { file: SceneFile; draft: Draft }) => {
    setConfirmed(next)
    setWhatIf(null)
    setReviewing(false)
    // A step can disappear, for example when its only claim was removed.
    const step = next.file.steps.find((s) => s.id === stepId) ?? next.file.steps[0]!
    const { min, max } = sceneAtStep(next.file, step.id).offset.value
    setStepId(step.id)
    setOffset((o) => clamp(o, min, max))
  }

  return (
    <div className={tour === null ? 'page' : 'page touring'}>
      {tour !== null ? (
        <Tour at={tour} now={solution} start={start} onGo={goTo} onEnd={endTour} />
      ) : (
        <header className="top">
          <h1>Offset</h1>
          <p>Which van took the case?</p>
          <button type="button" className="walk" onClick={() => goTo(0)}>
            Walk me through it
          </button>
          <div className="switch" role="group" aria-label="Case">
            {(['main', 'second', 'own'] as const).map((k) => (
              <button key={k} type="button" aria-pressed={k === (trying ? 'own' : key)} onClick={() => pickTab(k)}>
                {LABELS[k]}
              </button>
            ))}
          </div>
        </header>
      )}
      {trying ? (
        <TryYourOwn form={form} onForm={setForm} onReset={() => setForm(formFrom(mainCase.scene))} />
      ) : (
        <main>
          <VerdictBar
            solution={solution}
            whatIf={whatIf}
            onUndo={() => setWhatIf(null)}
            onWorking={() => setWorking(true)}
          />
          <Steps file={file} current={stepId} onPick={pickStep} />
          <div className="columns">
            <Corridor start={start} solution={solution} offset={offset} onOffset={setOffset} />
            <Evidence
              solution={solution}
              photos={key === 'main' ? photos : {}}
              origin={
                key === 'main'
                  ? originSummary(shown.draft)
                  : 'Our own fictional example, so there are no photos.'
              }
              onReview={key === 'main' && tour === null ? () => setReviewing(true) : undefined}
            />
            <Findings solution={solution} onTry={tryOut} />
          </div>
        </main>
      )}
      {working && (
        <Working
          start={start}
          solution={solution}
          photos={key === 'main' ? photos : {}}
          onClose={() => setWorking(false)}
        />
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

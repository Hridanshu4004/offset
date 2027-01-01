import { useMemo, useState } from 'react'
import { afterCheck, type WhatIf } from '../engine/nextCheck'
import { solve } from '../engine/solve'
import { caseIdOf, handDraft, originSummary, vanIdOf, type Draft } from '../readings/draft'
import { recordings } from '../readings/recorded'
import { STILLS } from '../readings/stills'
import { mainCase, sceneAtStep, secondVenue, type SceneFile } from '../scenes'
import { formFrom, fromHash } from '../scenes/own'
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

const BASES: Record<Key, SceneFile> = { main: mainCase, second: secondVenue }
const original: Record<Key, { file: SceneFile; draft: Draft }> = {
  main: { file: mainCase, draft: handDraft(mainCase, STILLS) },
  second: { file: secondVenue, draft: handDraft(secondVenue, STILLS) },
}
const sharedForm = fromHash(location.hash)

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

export function App() {
  const [key, setKey] = useState<Key>('main')
  const [trying, setTrying] = useState(sharedForm !== null)
  const [form, setForm] = useState(() => sharedForm ?? formFrom(mainCase.scene))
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
  const { file, draft } = shown[key]
  const photos = useMemo(
    () =>
      Object.fromEntries(
        draft.stills.map((s) => [s.camera === 'desk' ? caseIdOf(s) : vanIdOf(s), s.src]),
      ),
    [draft],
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
    setStepId(confirmed.main.file.steps[0]!.id)
    setOffset(confirmed.main.file.scene.offset.value.min)
    setWhatIf(null)
  }
  const pickTab = (next: Tab) => {
    setTrying(next === 'own')
    setWhatIf(null)
    if (next === 'own' || next === key) return
    const { scene, steps } = shown[next].file
    setKey(next)
    setStepId(steps[0]!.id)
    setOffset(scene.offset.value.min)
  }
  const confirm = (next: { file: SceneFile; draft: Draft }) => {
    setConfirmed((c) => ({ ...c, [key]: next }))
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
          <h1>
            <svg viewBox="0 0 38 36" aria-hidden="true">
              <circle cx="15" cy="15" r="11" />
              <circle cx="23" cy="21" r="11" />
            </svg>
            Offset
          </h1>
          <div className="switch" role="group" aria-label="Case">
            {(['main', 'second', 'own'] as const).map((k) => (
              <button key={k} type="button" aria-pressed={k === (trying ? 'own' : key)} onClick={() => pickTab(k)}>
                {LABELS[k]}
              </button>
            ))}
          </div>
          <button type="button" className="walk" onClick={() => goTo(0)}>
            <svg width="14" height="16" viewBox="0 0 14 16" aria-hidden="true">
              <path fill="currentColor" d="M1 1v14l12-7z" />
            </svg>
            Walk me through it
          </button>
        </header>
      )}
      {trying ? (
        <TryYourOwn form={form} onForm={setForm} onReset={() => setForm(formFrom(mainCase.scene))} />
      ) : (
        <main>
          <div className="stage">
          <div className="decision">
          <VerdictBar
            solution={solution}
            whatIf={whatIf}
            onUndo={() => setWhatIf(null)}
            onWorking={() => setWorking(true)}
            onCheck={() => document.querySelector<HTMLButtonElement>('.findings .try')?.focus()}
          />
          <Steps file={file} current={stepId} onPick={pickStep} />
          </div>
          <Corridor key={key} photos={photos} start={start} solution={solution} offset={offset} onOffset={setOffset} />
          </div>
          <div className="columns">
            <Evidence
              solution={solution}
              photos={photos}
              origin={`${file.scene.fictional ? 'Our own fictional example, with drawn photos. ' : ''}${originSummary(draft)}`}
              onReview={tour === null ? () => setReviewing(true) : undefined}
              reviewLabel={
                recordings[0] && draft.stills.every((s) => s.origin.kind === 'hand')
                  ? 'See what the AI read'
                  : 'Check the readings'
              }
            />
            <Findings solution={solution} onTry={tryOut} />
          </div>
        </main>
      )}
      {working && (
        <Working
          start={start}
          solution={solution}
          photos={photos}
          onClose={() => setWorking(false)}
        />
      )}
      {reviewing && (
        <Review
          base={BASES[key]}
          start={confirmed[key].draft}
          onConfirm={confirm}
          onClose={() => setReviewing(false)}
        />
      )}
    </div>
  )
}

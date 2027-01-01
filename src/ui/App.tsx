import { useMemo, useState } from 'react'
import { afterCheck, type WhatIf } from '../engine/nextCheck'
import { solve } from '../engine/solve'
import { caseIdOf, handDraft, originSummary, vanIdOf, type Draft } from '../readings/draft'
import { STILLS } from '../readings/stills'
import { mainCase, sceneAtStep, secondVenue, type SceneFile } from '../scenes'
import { formFrom, fromHash } from '../scenes/own'
import { CaseView } from './CaseView'
import { Review } from './Review'
import { Steps } from './Steps'
import { TOUR } from './tourStops'
import { Tour } from './Tour'
import { TryYourOwn } from './TryYourOwn'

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

function useCase(file: SceneFile, draft: Draft, stepId: string, whatIf: WhatIf | null) {
  const photos = useMemo(
    () =>
      Object.fromEntries(
        draft.stills.map((s) => [s.camera === 'desk' ? `desk:${caseIdOf(s)}` : `dock:${vanIdOf(s)}`, s.src]),
      ),
    [draft],
  )
  const solution = useMemo(() => {
    const scene = sceneAtStep(file, stepId)
    return solve(whatIf ? afterCheck(scene, whatIf) : scene)
  }, [file, stepId, whatIf])
  // The slider covers the original range, so it can show offsets later evidence excludes.
  // A marking seen in a van applies at every offset.
  const start = useMemo(() => solve({ ...file.scene, sightings: solution.scene.sightings }), [file, solution])

  return { start, solution, photos }
}

// The walkthrough has its own official inputs. Closing it leaves the user's selections intact.
function Walkthrough({ onEnd }: { onEnd: () => void }) {
  const [at, setAt] = useState(0)
  const stop = TOUR[at]!
  const { file, draft } = original[stop.scene]
  const { start, solution, photos } = useCase(file, draft, stop.stepId, stop.whatIf ?? null)
  return (
    <Tour
      at={at}
      now={solution}
      photos={photos}
      start={start}
      onGo={(next) => {
        setAt(next)
        window.scrollTo(0, 0)
      }}
      onEnd={onEnd}
    />
  )
}

export function App() {
  const [key, setKey] = useState<Key>('main')
  const [trying, setTrying] = useState(sharedForm !== null)
  const [form, setForm] = useState(() => sharedForm ?? formFrom(mainCase.scene))
  const [stepId, setStepId] = useState('cameras')
  const [offset, setOffset] = useState(mainCase.scene.offset.value.min)
  // Only confirmed readings live here. The review screen keeps its own draft.
  const [confirmed, setConfirmed] = useState(original)
  const [whatIf, setWhatIf] = useState<WhatIf | null>(null)
  const [touring, setTouring] = useState(false)
  const [reviewing, setReviewing] = useState(false)

  const { file, draft } = confirmed[key]
  const { start, solution, photos } = useCase(file, draft, stepId, whatIf)

  const pickStep = (id: string) => {
    const { min } = sceneAtStep(file, id).offset.value
    setStepId(id)
    setWhatIf(null)
    setOffset(min)
  }
  const tryOut = (next: WhatIf) => {
    setWhatIf(next)
    if (next.check.kind === 'exact_offset') setOffset(Number(next.key))
  }
  const endTour = () => {
    setTouring(false)
    requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('.walk')?.focus())
  }
  const pickTab = (next: Tab) => {
    setTrying(next === 'own')
    setWhatIf(null)
    if (next === 'own' || next === key) return
    const { scene, steps } = confirmed[next].file
    setKey(next)
    setStepId(steps[0]!.id)
    setOffset(scene.offset.value.min)
  }
  const confirm = (next: { file: SceneFile; draft: Draft }) => {
    setConfirmed((c) => ({ ...c, [key]: next }))
    setWhatIf(null)
    setReviewing(false)
    requestAnimationFrame(() => {
      const title = document.querySelector<HTMLElement>('.verdict h2')
      title?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    })
    // A step can disappear, for example when its only claim was removed.
    const step = next.file.steps.find((s) => s.id === stepId) ?? next.file.steps[0]!
    const { min, max } = sceneAtStep(next.file, step.id).offset.value
    setStepId(step.id)
    setOffset((o) => clamp(o, min, max))
  }

  return (
    <>
      {touring && <Walkthrough onEnd={endTour} />}
      <div className="page" hidden={touring}>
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
          <button
            type="button"
            className="walk"
            onClick={() => {
              window.scrollTo(0, 0)
              setTouring(true)
            }}
          >
            <svg width="14" height="16" viewBox="0 0 14 16" aria-hidden="true">
              <path fill="currentColor" d="M1 1v14l12-7z" />
            </svg>
            Walk me through it
          </button>
        </header>
        {trying ? (
          <TryYourOwn form={form} onForm={setForm} onReset={() => setForm(formFrom(mainCase.scene))} />
        ) : (
          <main>
            <CaseView
              key={key}
              start={start}
              solution={solution}
              photos={photos}
              offset={offset}
              onOffset={setOffset}
              whatIf={whatIf}
              onUndo={() => setWhatIf(null)}
              onTry={tryOut}
              origin={originSummary(draft)}
              onReview={() => setReviewing(true)}
            >
              <Steps file={file} current={stepId} onPick={pickStep} />
            </CaseView>
          </main>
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
    </>
  )
}

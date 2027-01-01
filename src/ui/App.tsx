import { useMemo, useState } from 'react'
import { solve } from '../engine/solve'
import { mainCase, sceneAtStep, secondVenue, type SceneFile } from '../scenes'
import { Corridor } from './Corridor'
import { Evidence } from './Evidence'
import { Findings } from './Findings'
import { Steps } from './Steps'
import { VerdictBar } from './VerdictBar'

const FILES: { key: string; label: string; file: SceneFile }[] = [
  { key: 'main', label: 'Main case', file: mainCase },
  { key: 'second', label: 'Second venue', file: secondVenue },
]

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

export function App() {
  const [key, setKey] = useState('main')
  const [stepId, setStepId] = useState('cameras')
  const [offset, setOffset] = useState(mainCase.scene.offset.value.min)

  const { file } = FILES.find((f) => f.key === key)!
  const solution = useMemo(() => solve(sceneAtStep(file, stepId)), [file, stepId])
  // The slider covers the original range, so it can show offsets later evidence excludes.
  const start = useMemo(() => solve(file.scene), [file])

  const pickStep = (id: string) => {
    const { min, max } = sceneAtStep(file, id).offset.value
    setStepId(id)
    setOffset((o) => clamp(o, min, max))
  }
  const pickScene = (next: (typeof FILES)[number]) => {
    setKey(next.key)
    setStepId(next.file.steps[0]!.id)
    setOffset(next.file.scene.offset.value.min)
  }

  return (
    <div className="page">
      <header className="top">
        <h1>Offset</h1>
        <p>Which van took the case?</p>
        <div className="switch" role="group" aria-label="Case">
          {FILES.map((f) => (
            <button key={f.key} type="button" aria-pressed={f.key === key} onClick={() => pickScene(f)}>
              {f.label}
            </button>
          ))}
        </div>
      </header>
      <main>
        <VerdictBar solution={solution} />
        <Steps file={file} current={stepId} onPick={pickStep} />
        <div className="columns">
          <Corridor start={start} solution={solution} offset={offset} onOffset={setOffset} />
          <Evidence solution={solution} />
          <Findings solution={solution} />
        </div>
      </main>
    </div>
  )
}

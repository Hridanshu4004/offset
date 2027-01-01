import { solve } from '../engine/solve'
import { sceneAtStep, type SceneFile } from '../scenes'

const fitting = (file: SceneFile, id: string) =>
  solve(sceneAtStep(file, id)).routes.filter((r) => r.possibleOffsets.length > 0).length

interface Props {
  file: SceneFile
  current: string
  onPick: (id: string) => void
}

export function Steps({ file, current, onPick }: Props) {
  // Blurred and exact are two versions of the same flash check, so each is
  // compared with the last step before any clock check.
  const lastUncalibrated = file.steps.filter((s) => !s.offset).at(-1)!.id
  return (
    <div className="steps" role="group" aria-label="Evidence available">
      {file.steps.map((s, i) => {
        const before = s.offset ? lastUncalibrated : file.steps[i - 1]?.id
        const now = fitting(file, s.id)
        return (
          <button key={s.id} type="button" aria-pressed={s.id === current} onClick={() => onPick(s.id)}>
            <b>{s.label}</b>
            <span>
              {before
                ? `Routes: ${fitting(file, before)} before, ${now} after`
                : `Routes that fit: ${now}`}
            </span>
          </button>
        )
      })}
    </div>
  )
}

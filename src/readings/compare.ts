import { vanIdOf, withStillReading, type StillRow } from './draft'
import type { StillReading } from './schema'

export interface Compared {
  field: string
  read: string
  correct: string
  ok: boolean
}

/** One AI reading next to the hand-checked values for the same photo. */
export function compareStill(correct: StillRow, reading: StillReading): Compared[] {
  const got = withStillReading(correct, reading, { kind: 'hand' })
  const row = (field: string, read: string, right: string, ok = read === right): Compared => ({
    field,
    read: read || '(nothing)',
    correct: right || '(nothing)',
    ok,
  })
  return [
    row('camera', got.camera, correct.camera),
    row('time', got.time, correct.time),
    row('marking', got.marking, correct.marking),
    row('van', got.van, correct.van, vanIdOf(got) === vanIdOf(correct)),
  ]
}

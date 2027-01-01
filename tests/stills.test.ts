import { existsSync } from 'node:fs'
import { expect, test } from 'vitest'

test.each(['desk-160210', 'desk-160214', 'dock-160223', 'dock-160226'])(
  'official still %s is in the repo',
  (name) => {
    expect(existsSync(`stills/${name}.png`)).toBe(true)
  },
)

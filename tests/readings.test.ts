import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { solve } from '../src/engine/solve'
import { verdict } from '../src/engine/verdict'
import {
  buildScene,
  claimsFromNote,
  flashOffset,
  handDraft,
  originSummary,
  stillProblems,
  withFlashReading,
  withRecording,
  withStillReading,
  type Draft,
  type Origin,
  type StillRow,
} from '../src/readings/draft'
import { compareStill } from '../src/readings/compare'
import { recordings } from '../src/readings/recorded'
import type { StillReading } from '../src/readings/schema'
import { mainCase, sceneAtStep } from '../src/scenes'

const hand = handDraft(mainCase, {})
const live: Origin = { kind: 'live', model: 'test-model' }
const built = (draft: Draft) => {
  const r = buildScene(mainCase, draft)
  if (!r.file) throw new Error(r.errors.join(' '))
  return r.file
}
const edit = (i: number, change: Partial<StillRow>): Draft => ({
  ...hand,
  stills: hand.stills.map((s, j) => (i === j ? { ...s, ...change } : s)),
})
const flash = (a0: string, a1: string, b0: string, b1: string): Draft['flash'] => ({
  desk: { ...hand.flash.desk, earliest: a0, latest: a1 },
  dock: { ...hand.flash.dock, earliest: b0, latest: b1 },
})
const dockReading: StillReading = {
  camera: 'dock',
  timestamp: '16:02:23',
  marking: 'none visible',
  otherMarking: null,
  vanLabel: 'NORTH',
  cannotSee: [],
}

test('confirming the hand-entered readings gives back the same scene and steps', () => {
  expect(built(hand)).toEqual(mainCase)
  expect(hand.stills.map((s) => s.id)).toEqual(['desk-160210', 'desk-160214', 'dock-160223', 'dock-160226'])
})

describe('a dock photo never identifies a case', () => {
  const claimed = withStillReading(hand.stills[2]!, { ...dockReading, marking: 'circle' }, live)

  test('a marking read there is shown as it was read, flagged, and blocks confirming', () => {
    expect(claimed.marking).toBe('circle')
    expect(stillProblems(claimed).join()).toContain('"circle"')
    expect(buildScene(mainCase, edit(2, claimed)).file).toBeNull()
  })

  test('a plain back is accepted, and NORTH becomes the north van', () => {
    const row = withStillReading(hand.stills[2]!, dockReading, live)
    expect(stillProblems(row)).toEqual([])
    expect(built(edit(2, row)).scene.arrivals[0]!.vanId).toBe('north')
  })
})

test('a reading is compared with the correct values field by field', () => {
  const wrong = (r: StillReading) => compareStill(hand.stills[2]!, r).filter((c) => !c.ok)
  expect(wrong(dockReading)).toEqual([])
  expect(wrong({ ...dockReading, marking: 'circle', timestamp: null })).toEqual([
    { field: 'time', read: '(nothing)', correct: '16:02:23', ok: false },
    { field: 'marking', read: 'circle', correct: 'none visible', ok: false },
  ])
})

describe('bad readings are reported, not guessed past', () => {
  test.each<[string, number, Partial<StillRow>]>([
    ['unreadable time', 0, { time: '' }],
    ['impossible time', 0, { time: '25:00:00' }],
    ['no marking on a desk photo', 1, { marking: 'none visible' }],
    ['unknown camera', 0, { camera: 'unknown' }],
    ['same marking twice', 1, { marking: 'circle' }],
    ['same van twice', 3, { van: 'north' }],
    ['a desk photo read as a dock photo', 0, { camera: 'dock', marking: 'none visible', van: 'east' }],
    ['the needed case is missing', 0, { marking: 'square' }],
    ['the van in question is missing', 2, { van: 'east' }],
  ])('%s', (_, i, change) => {
    const r = buildScene(mainCase, edit(i, change))
    expect(r.file).toBeNull()
    expect(r.errors.length).toBeGreaterThan(0)
  })

  test('an edited time changes what the solver says', () => {
    const file = built(edit(0, { time: '16:02:40' }))
    expect(verdict(solve(file.scene)).kind).toBe('CONFLICT')
  })
})

describe('notes', () => {
  const claim = { speaker: null, certainty: 'I think', quote: 'I think it went there.' }
  const read = (caseWords: string, vanWords: string) =>
    claimsFromNote(mainCase, hand, { claims: [{ ...claim, caseWords, vanWords }] }, live)[0]!

  test.each([
    ['stripes', 'north', 'stripes', 'north'],
    ['the sound mixer', 'the South van', 'stripes', 'south'],
    ['projector', 'north', 'circle', 'north'],
    ['the grey one', 'east', '', ''],
    ['stripes or circle', 'north', '', 'north'],
  ])('"%s" and "%s" match %j and %j', (caseWords, vanWords, caseId, vanId) => {
    expect(read(caseWords, vanWords)).toMatchObject({ caseId, vanId })
  })

  test('an unmatched claim must be settled by the user', () => {
    expect(buildScene(mainCase, { ...hand, claims: [read('the grey one', 'north')] }).file).toBeNull()
  })

  test('no claim, whatever it says, removes a route', () => {
    const before = solve(mainCase.scene).survivors.length
    for (const c of ['stripes', 'circle']) {
      for (const v of ['north', 'south']) {
        const file = built({ ...hand, claims: [read(c, v), read(c, v)] })
        expect(solve(sceneAtStep(file, 'volunteer')).survivors).toHaveLength(before)
      }
    }
  })

  test('with no claims the volunteer step goes away', () => {
    expect(built({ ...hand, claims: [] }).steps.map((s) => s.id)).toEqual(['cameras', 'blurred', 'exact'])
  })
})

describe('replaying a recording', () => {
  const recording = {
    model: 'test-model',
    recordedAt: '2027-01-01T12:00:00.000Z',
    stills: { 'dock-160223': { sha256: 'x', reading: dockReading } },
    note: {
      text: hand.note,
      reading: {
        claims: [
          { caseWords: 'stripes', vanWords: 'north', speaker: null, certainty: 'I think', quote: hand.note },
        ],
      },
    },
  }

  test('only the photos it holds change, and they are labelled recorded', () => {
    const d = withRecording(mainCase, hand, recording)
    expect(d.stills.map((s) => s.origin.kind)).toEqual(['hand', 'hand', 'recorded', 'hand'])
    expect(d.claims[0]).toMatchObject({ caseId: 'stripes', vanId: 'north', origin: { kind: 'recorded' } })
    expect(originSummary(d)).toContain('1 recorded reading by test-model, 2027-01-01')
    expect(built(d).scene.arrivals).toEqual(mainCase.scene.arrivals)
  })

  test('a changed note does not get the old note reading', () => {
    const d = withRecording(mainCase, { ...hand, note: 'The circle went north.' }, recording)
    expect(d.claims).toEqual(hand.claims)
  })
})

describe('flash photos', () => {
  test('sharp clocks give one offset, blurred clocks give a range', () => {
    expect(flashOffset(flash('16:03:00', '16:03:00', '16:03:07', '16:03:07'))).toEqual({ min: 7, max: 7 })
    expect(flashOffset(flash('16:03:00', '16:03:00', '16:03:06', '16:03:07'))).toEqual({ min: 6, max: 7 })
    expect(flashOffset(flash('16:03:00', '16:03:01', '16:03:07', '16:03:07'))).toEqual({ min: 6, max: 7 })
    expect(flashOffset(hand.flash)).toBeNull()
  })

  test('a range is cut to the stated 5 to 7, and added as its own step', () => {
    const file = built({ ...hand, flash: flash('16:03:00', '16:03:00', '16:03:06', '16:03:09') })
    const scene = sceneAtStep(file, 'flash-photos')
    expect(scene.offset.value).toEqual({ min: 6, max: 7 })
    expect(verdict(solve(scene)).kind).toBe('LET_IT_GO')
  })

  test.each([
    ['outside the stated range', flash('16:03:00', '16:03:00', '16:03:09', '16:03:09')],
    ['half filled in', flash('16:03:00', '16:03:00', '', '')],
    ['backwards', flash('16:03:02', '16:03:00', '16:03:07', '16:03:07')],
  ])('%s is refused', (_, f) => {
    expect(buildScene(mainCase, { ...hand, flash: f }).file).toBeNull()
  })

  test('an unreadable clock stays empty', () => {
    const r = withFlashReading(
      { camera: 'desk', flashVisible: true, earliest: null, latest: null, cannotSee: [] },
      live,
    )
    expect(r).toMatchObject({ earliest: '', latest: '' })
  })
})

describe('the label says how the readings were really made', () => {
  test('by hand, live, corrected and mixed', () => {
    expect(originSummary(hand)).toBe('Readings entered by hand.')
    const all = hand.stills.map((s) => ({ ...s, origin: live }))
    expect(originSummary({ ...hand, stills: all })).toBe(
      'Photos read live by test-model. Confirmed by a person.',
    )
    const mixed = originSummary(edit(0, { origin: live, edited: true }))
    expect(mixed).toContain('1 read live by test-model, corrected by hand')
    expect(mixed).toContain('3 entered by hand')
  })
})

test('every recorded reading belongs to the photo it is replayed for', () => {
  // Passes with no recordings. `npm run record` is the only thing that creates them.
  for (const r of recordings) {
    for (const [id, { sha256 }] of Object.entries(r.stills)) {
      expect(createHash('sha256').update(readFileSync(`stills/${id}.png`)).digest('hex')).toBe(sha256)
    }
  }
})

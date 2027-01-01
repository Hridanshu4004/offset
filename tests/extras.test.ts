import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { driverMessage, explainWaiting } from '../src/engine/explain'
import { solve } from '../src/engine/solve'
import { verdict } from '../src/engine/verdict'
import { whenToLook, type Costs } from '../src/engine/waiting'
import { compareStill } from '../src/readings/compare'
import { buildScene, handDraft, withRecording } from '../src/readings/draft'
import { recordings } from '../src/readings/recorded'
import { mainCase, sceneAtStep, secondVenue } from '../src/scenes'
import { addCase, formFrom, fromHash, ownScene, toHash } from '../src/scenes/own'
import { main, seeded, withOffset } from './helpers'

describe('is it worth waiting to look', () => {
  /** The cheapest choice worked out directly, as a check on the formula. */
  const cheapest = (p: number, c: Costs) => {
    const cost = { go: p * c.wrongDelivery, recall: c.recall, look: c.look + p * c.recall }
    return (Object.keys(cost) as (keyof typeof cost)[]).sort((a, b) => cost[a] - cost[b])[0]
  }

  test('agrees with comparing the three costs directly', () => {
    const r = seeded(3)
    for (let i = 0; i < 3000; i++) {
      const c = { wrongDelivery: r.int(2, 200), recall: r.int(1, 100), look: r.int(0, 40) }
      const p = (r.int(0, 999) + 0.5) / 1000
      const w = whenToLook(c)
      if (w.kind === 'never_recall') {
        expect(c.recall).toBeGreaterThanOrEqual(c.wrongDelivery)
        continue
      }
      const edges = w.kind === 'look' ? [w.from, w.to] : [w.at, w.at]
      if (edges.some((e) => Math.abs(e - p) < 1e-9)) continue
      expect(cheapest(p, c)).toBe(p < edges[0]! ? 'go' : p > edges[1]! ? 'recall' : 'look')
    }
  })

  test('the example on screen', () => {
    expect(explainWaiting(whenToLook({ wrongDelivery: 120, recall: 40, look: 5 }))).toContain('between 6% and 88%')
  })

  test.each([NaN, -1, Infinity])('a cost of %s is refused', (bad) => {
    expect(() => whenToLook({ wrongDelivery: 120, recall: 40, look: bad })).toThrow()
  })
})

test('the driver message follows the verdict', () => {
  expect(driverMessage(solve(withOffset(main, 7)))).toBe(
    'North van: carry on. You have the projector (circle marking).',
  )
  expect(driverMessage(solve(sceneAtStep(secondVenue, 'exact')))).toBe(
    'East van: please turn back when it is safe. You need the star case, but you have the triangle case.',
  )
  const ask = driverMessage(solve(main))
  expect(ask).toContain('read the marking')
  expect(ask).not.toMatch(/you have/i)
  expect(driverMessage(solve(withOffset(main, 60)))).toContain('call us')
})

describe('shared links', () => {
  test('a link gives back the same numbers', () => {
    const form = addCase(formFrom(mainCase.scene))
    form.cases[0]!.marking = 'a&b,@;#<é>%'
    expect(fromHash(toHash(form))).toEqual(form)
    expect(ownScene(fromHash(toHash(formFrom(mainCase.scene)))!).errors).toEqual([])
  })
  const form = formFrom(mainCase.scene)
  test.each([
    ['nothing', ''],
    ['another hash', '#top'],
    ['broken text', '#own=%E0%A4%A'],
    ['too few parts', '#own=hello'],
    ['uneven lists', toHash({ ...form, vans: form.vans.slice(1) })],
    ['a question about a van that is not there', toHash({ ...form, needVan: 9 })],
    ['very long text', toHash({ ...form, offset: { min: '1'.repeat(500), max: '2' } })],
  ])('%s is ignored', (_, hash) => expect(fromHash(hash)).toBeNull())
})

describe('the saved AI readings', () => {
  const saved = recordings[0]!
  const fileOf = (id: string) => [`stills/${id}.png`, `stills-second-venue/${id}.png`].find((f) => existsSync(f))!

  test('belong to exactly the photos in this repo', () => {
    const all = { ...saved.stills, ...saved.flash }
    expect(Object.keys(all)).toHaveLength(10)
    for (const [id, { sha256 }] of Object.entries(all)) {
      expect(createHash('sha256').update(readFileSync(fileOf(id))).digest('hex')).toBe(sha256)
    }
  })

  test.each([
    ['main case', mainCase],
    ['second venue', secondVenue],
  ])('%s: once confirmed, they give the same verdicts as the hand-entered values', (_, base) => {
    const draft = withRecording(base, handDraft(base, {}), saved)
    expect(draft.stills.every((s) => s.origin.kind === 'recorded')).toBe(true)
    const built = buildScene(base, draft)
    expect(built.errors).toEqual([])
    for (const { id } of base.steps) {
      expect(verdict(solve(sceneAtStep(built.file!, id)))).toEqual(verdict(solve(sceneAtStep(base, id))))
    }
  })

  test('every value the solver uses was read correctly, and no dock marking was guessed', () => {
    for (const base of [mainCase, secondVenue]) {
      for (const row of handDraft(base, {}).stills) {
        const wrong = compareStill(row, saved.stills[row.id]!.reading).filter((c) => !c.ok)
        // The model puts the EXIT sign in the van field of the official desk photos. Desk photos have no van.
        expect(wrong.every((c) => c.field === 'van' && row.camera === 'desk')).toBe(true)
      }
    }
  })
})

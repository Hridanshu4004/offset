import { MAX_CASES, MIN_CASES } from '../engine/solve'
import { formatClock, parseClock } from '../engine/time'
import type { Range, Scene } from '../engine/types'

/* "Try your own": plain text fields that a person types, and the checked scene they make. */

export interface OwnForm {
  cases: { marking: string; left: string }[]
  vans: { name: string; reached: string }[]
  /** Positions in the lists above, so renaming a case or van keeps the choice. */
  needVan: number
  needCase: number
  offset: { min: string; max: string }
  trip: { min: string; max: string }
}

/** Widest offset range we accept, in seconds. It keeps the slider usable and the page quick. */
export const MAX_OFFSET_SPAN = 20

const SPARE_MARKINGS = ['triangle', 'star', 'diamond']
const SPARE_VANS = ['east', 'west', 'harbour']

/** Start from a known scene, so there is always something to change. */
export function formFrom({ departures, arrivals, offset, trip, need }: Scene): OwnForm {
  const text = ({ min, max }: Range) => ({ min: String(min), max: String(max) })
  return {
    cases: departures.map((d) => ({ marking: d.label, left: formatClock(d.time.value) })),
    vans: arrivals.map((a) => ({ name: a.label, reached: formatClock(a.time.value) })),
    needVan: arrivals.findIndex((a) => a.vanId === need.vanId),
    needCase: departures.findIndex((d) => d.caseId === need.caseId),
    offset: text(offset.value),
    trip: text(trip.value),
  }
}

/** One more case and one more van, each 3 s after the last one. */
export function addCase(form: OwnForm): OwnForm {
  if (form.cases.length >= MAX_CASES) return form
  const unused = (spare: string[], taken: string[]) => spare.find((s) => !taken.map(tidy).includes(s)) ?? ''
  const later = (clock: string | undefined) => {
    try {
      return formatClock(parseClock(clock ?? '') + 3)
    } catch {
      return ''
    }
  }
  return {
    ...form,
    cases: [
      ...form.cases,
      { marking: unused(SPARE_MARKINGS, form.cases.map((c) => c.marking)), left: later(form.cases.at(-1)?.left) },
    ],
    vans: [
      ...form.vans,
      { name: unused(SPARE_VANS, form.vans.map((v) => v.name)), reached: later(form.vans.at(-1)?.reached) },
    ],
  }
}

export function removeCase(form: OwnForm): OwnForm {
  if (form.cases.length <= MIN_CASES) return form
  const last = form.cases.length - 2
  return {
    ...form,
    cases: form.cases.slice(0, -1),
    vans: form.vans.slice(0, -1),
    needVan: Math.min(form.needVan, last),
    needCase: Math.min(form.needCase, last),
  }
}

const tidy = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase()

export type Own = { scene: Scene; errors: [] } | { scene: null; errors: string[] }

/** Every problem is listed. Nothing is filled in or corrected for the user. */
export function ownScene(form: OwnForm): Own {
  const errors: string[] = []
  const names = (what: string, list: string[]) => {
    const ids = list.map(tidy)
    if (ids.some((id) => !id)) errors.push(`Every ${what} needs a name.`)
    else if (new Set(ids).size < ids.length) errors.push(`Each ${what} needs a different name.`)
    return ids
  }
  const clock = (text: string, whose: string) => {
    try {
      return parseClock(text)
    } catch {
      errors.push(`${whose}: enter the time as HH:MM:SS.`)
      return 0
    }
  }
  const range = (what: string, { min, max }: OwnForm['offset']): Range => {
    const whole = [min, max].map((t) => (/^-?\d{1,5}$/.test(t.trim()) ? Number(t) : null))
    const [lo, hi] = whole
    if (lo == null || hi == null) errors.push(`${what}: enter whole seconds.`)
    else if (lo > hi) errors.push(`${what}: the first number is larger than the second.`)
    else return { min: lo, max: hi }
    return { min: 0, max: 0 }
  }

  const caseIds = names('case', form.cases.map((c) => c.marking))
  const vanIds = names('van', form.vans.map((v) => v.name))
  const left = form.cases.map((c, i) => clock(c.left, `Case ${i + 1}`))
  const reached = form.vans.map((v, i) => clock(v.reached, `Van ${i + 1}`))
  const offset = range('Dock clock', form.offset)
  const trip = range('Trip time', form.trip)
  if (trip.min < 0) errors.push('Trip time: a trip cannot take less than 0 s.')
  if (offset.max - offset.min > MAX_OFFSET_SPAN) {
    errors.push(`Dock clock: keep the range within ${MAX_OFFSET_SPAN} s.`)
  }
  if (errors.length) return { scene: null, errors }

  const typed = <T>(value: T) => ({ value, basis: 'stated' as const, source: 'Typed in by you' })
  return {
    errors: [],
    scene: {
      id: 'own',
      title: 'Your own numbers',
      departures: caseIds.map((id, i) => ({ caseId: id, label: id, time: typed(left[i]!) })),
      arrivals: vanIds.map((id, i) => ({ vanId: id, label: id, time: typed(reached[i]!) })),
      offset: typed(offset),
      trip: typed(trip),
      need: { vanId: vanIds[form.needVan]!, caseId: caseIds[form.needCase]! },
    },
  }
}

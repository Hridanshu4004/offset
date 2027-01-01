import { formatClock, offsetFromFlash, parseClock } from '../engine/time'
import type { Claim, Range } from '../engine/types'
import type { SceneFile, Step } from '../scenes'
import type { Recording } from './recorded'
import { NOT_VISIBLE, type FlashReading, type NoteReading, type StillReading } from './schema'

/*
 * A draft holds readings that nobody has confirmed yet. Only buildScene() turns a draft
 * into something the solver can use, and the app calls it when the user confirms.
 */

export type Origin =
  | { kind: 'hand' }
  | { kind: 'live'; model: string }
  | { kind: 'recorded'; model: string; recordedAt: string }

interface Row {
  origin: Origin
  /** True once a person changed a value that an AI read. */
  edited: boolean
}

export type Camera = StillReading['camera']

export interface StillRow extends Row {
  id: string
  src: string
  camera: Camera
  time: string
  marking: string
  van: string
  cannotSee: string[]
}

export interface ClaimRow extends Row {
  quote: string
  speaker: string
  certainty: string
  caseId: string
  vanId: string
}

export interface FlashRow extends Row {
  earliest: string
  latest: string
}

export interface Draft {
  stills: StillRow[]
  note: string
  claims: ClaimRow[]
  flash: { desk: FlashRow; dock: FlashRow }
}

const HAND: Row = { origin: { kind: 'hand' }, edited: false }
const DEFAULT_SPEAKER = 'the volunteer'

const tidy = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase()
export const caseIdOf = (row: StillRow) => tidy(row.marking)
export const vanIdOf = (row: StillRow) => tidy(row.van).replace(/ (van|door)$/, '')

/** The hand-entered scene as a draft. `photos` is keyed like "desk-160210". */
export function handDraft({ scene, steps }: SceneFile, photos: Record<string, string>): Draft {
  const row = (camera: 'desk' | 'dock', seconds: number, marking: string, van: string): StillRow => {
    const time = formatClock(seconds)
    const id = `${camera}-${time.replaceAll(':', '')}`
    return { ...HAND, id, src: photos[id] ?? '', camera, time, marking, van, cannotSee: [] }
  }
  const claims = steps.flatMap((s) => s.claims ?? [])
  return {
    stills: [
      ...scene.departures.map((d) => row('desk', d.time.value, d.label, '')),
      ...scene.arrivals.map((a) => row('dock', a.time.value, NOT_VISIBLE, a.label)),
    ],
    note: claims.map((c) => c.quote).join(' '),
    claims: claims.map((c) => ({ ...HAND, ...c })),
    flash: { desk: { ...HAND, earliest: '', latest: '' }, dock: { ...HAND, earliest: '', latest: '' } },
  }
}

/* ---------- Putting AI readings into the draft ---------- */

/** Copies what the AI said as it is. Anything odd is flagged by stillProblems, never fixed here. */
export function withStillReading(row: StillRow, r: StillReading, origin: Origin): StillRow {
  return {
    ...row,
    origin,
    edited: false,
    camera: r.camera,
    time: r.timestamp ?? '',
    marking: r.marking === 'other' ? (r.otherMarking ?? '') : r.marking,
    van: r.vanLabel ?? '',
    cannotSee: r.cannotSee,
  }
}

export function withFlashReading(r: FlashReading, origin: Origin): FlashRow {
  return { origin, edited: false, earliest: r.earliest ?? '', latest: r.latest ?? '' }
}

/** Match the note's words to a known case or van. No match or several: leave it for the user. */
function matchWords(words: string, options: { id: string; names: string[] }[]): string {
  const said = new Set(tidy(words).split(/[^\p{L}\p{N}]+/u))
  const hits = options.filter((o) => o.names.some((n) => tidy(n).split(' ').some((w) => said.has(w))))
  return hits.length === 1 ? hits[0]!.id : ''
}

export function claimsFromNote(base: SceneFile, draft: Draft, r: NoteReading, origin: Origin): ClaimRow[] {
  const cases = draft.stills
    .filter((s) => s.camera === 'desk' && caseIdOf(s))
    .map((s) => ({ id: caseIdOf(s), names: [s.marking, contentsOf(base, caseIdOf(s)) ?? ''].filter(Boolean) }))
  const vans = draft.stills
    .filter((s) => s.camera === 'dock' && vanIdOf(s))
    .map((s) => ({ id: vanIdOf(s), names: [vanIdOf(s)] }))
  return r.claims.map((c) => ({
    origin,
    edited: false,
    quote: c.quote,
    speaker: c.speaker ?? DEFAULT_SPEAKER,
    certainty: c.certainty ?? '',
    caseId: matchWords(c.caseWords, cases),
    vanId: matchWords(c.vanWords, vans),
  }))
}

/** Replays saved replies. A saved note reading is used only for the exact note it was made from. */
export function withRecording(base: SceneFile, draft: Draft, { model, recordedAt, stills, note }: Recording): Draft {
  const origin: Origin = { kind: 'recorded', model, recordedAt }
  const next = {
    ...draft,
    stills: draft.stills.map((s) => {
      const hit = stills[s.id]
      return hit ? withStillReading(s, hit.reading, origin) : s
    }),
  }
  return note && note.text.trim() === draft.note.trim()
    ? { ...next, claims: claimsFromNote(base, next, note.reading, origin) }
    : next
}

/* ---------- Checking and confirming ---------- */

const contentsOf = (base: SceneFile, caseId: string) =>
  base.scene.departures.find((d) => d.caseId === caseId)?.contents

function clockOrNull(text: string): number | null {
  try {
    return parseClock(text)
  } catch {
    return null
  }
}

/** What is wrong with one photo's reading, in words for the user. */
export function stillProblems(row: StillRow): string[] {
  const out: string[] = []
  if (row.camera === 'unknown') out.push('Choose which camera this is.')
  if (clockOrNull(row.time) === null) out.push('Enter the time as HH:MM:SS.')
  const marking = caseIdOf(row)
  if (row.camera === 'desk' && (!marking || marking === NOT_VISIBLE)) out.push('Enter the marking on this case.')
  if (row.camera === 'dock') {
    if (marking !== NOT_VISIBLE) {
      out.push(
        `Dock photos show plain backs, but this reading says "${row.marking || 'nothing'}". ` +
          `It was not used. Look at the photo and correct it.`,
      )
    }
    if (!vanIdOf(row)) out.push('Enter the van name.')
  }
  return out
}

/** Dock time minus desk time, with both clocks' blur carried through. Null if no flash was entered. */
export function flashOffset({ desk, dock }: Draft['flash']): Range | null {
  const typed = [desk.earliest, desk.latest, dock.earliest, dock.latest]
  if (typed.every((t) => !t.trim())) return null
  const [a0, a1, b0, b1] = typed.map(clockOrNull)
  if (a0 == null || a1 == null || b0 == null || b1 == null) {
    throw new Error('Flash photos: enter all four times as HH:MM:SS, or leave all four empty.')
  }
  if (a0 > a1 || b0 > b1) throw new Error('Flash photos: the earliest time is after the latest.')
  return { min: offsetFromFlash(a1, b0), max: offsetFromFlash(a0, b1) }
}

const wordRange = ({ min, max }: Range) =>
  min === max ? `${min}` : max - min === 1 ? `${min} or ${max}` : `${min} to ${max}`

const readBy = (rows: Row[]) =>
  rows.every((r) => r.origin.kind === 'hand')
    ? 'entered by hand'
    : rows.some((r) => r.edited || r.origin.kind === 'hand')
      ? 'read by AI, corrected by hand'
      : 'read by AI'

export type Built = { file: SceneFile; errors: [] } | { file: null; errors: string[] }

/** The only way from a draft to the solver. Returns every problem instead of guessing past it. */
export function buildScene(base: SceneFile, draft: Draft): Built {
  const errors: string[] = []
  const bad = draft.stills.filter((s) => stillProblems(s).length > 0).length
  if (bad) errors.push(bad === 1 ? 'One photo needs attention.' : `${bad} photos need attention.`)

  const byTime = (camera: Camera) =>
    draft.stills
      .filter((s) => s.camera === camera)
      .map((row) => ({ row, time: clockOrNull(row.time) ?? 0 }))
      .sort((a, b) => a.time - b.time)
  const desk = byTime('desk')
  const dock = byTime('dock')
  const caseIds = desk.map((d) => caseIdOf(d.row))
  const vanIds = dock.map((d) => vanIdOf(d.row))
  const { need, offset: stated } = base.scene

  if (!bad) {
    if (desk.length !== dock.length) {
      errors.push(`${desk.length} desk photos but ${dock.length} dock photos. Each case needs one of each.`)
    }
    if (new Set(caseIds).size !== caseIds.length) errors.push('Two desk photos have the same marking.')
    if (new Set(vanIds).size !== vanIds.length) errors.push('Two dock photos have the same van.')
    if (!caseIds.includes(need.caseId)) errors.push(`No desk photo shows the ${need.caseId}, which is the case we need.`)
    if (!vanIds.includes(need.vanId)) errors.push(`No dock photo shows the ${need.vanId} van, which is the one in question.`)
  }
  if (draft.claims.some((c) => !caseIds.includes(c.caseId) || !vanIds.includes(c.vanId))) {
    errors.push('Choose the case and van for each claim in the note, or remove it.')
  }

  const steps: Step[] = base.steps.flatMap((s) => {
    if (!s.claims) return [s]
    const claims = draft.claims.map(
      ({ origin: _o, edited: _e, ...c }): Claim => ({ ...c, speaker: c.speaker.trim() || DEFAULT_SPEAKER }),
    )
    return claims.length ? [{ ...s, claims }] : []
  })
  try {
    const flash = flashOffset(draft.flash)
    if (flash) {
      const min = Math.max(flash.min, stated.value.min)
      const max = Math.min(flash.max, stated.value.max)
      if (min > max) {
        errors.push(
          `The flash photos put the dock clock ${wordRange(flash)} s ahead, outside the stated ` +
            `${wordRange(stated.value)} s. Check the flash times.`,
        )
      } else {
        const source = `Flash photos (${wordRange(flash)} s), ${readBy([draft.flash.desk, draft.flash.dock])}`
        const label = `Your flash photos (${wordRange({ min, max })})`
        steps.push({ id: 'flash-photos', label, offset: { value: { min, max }, basis: 'seen', source } })
      }
    }
  } catch (e) {
    errors.push((e as Error).message)
  }
  if (errors.length) return { file: null, errors }

  const seen = (value: number, source: string) => ({ value, basis: 'seen' as const, source })
  return {
    errors: [],
    file: {
      steps,
      scene: {
        ...base.scene,
        departures: desk.map(({ row, time }) => ({
          caseId: caseIdOf(row),
          label: caseIdOf(row),
          contents: contentsOf(base, caseIdOf(row)),
          time: seen(time, base.scene.departures[0]!.time.source),
        })),
        arrivals: dock.map(({ row, time }) => ({
          vanId: vanIdOf(row),
          label: vanIdOf(row),
          time: seen(time, base.scene.arrivals[0]!.time.source),
        })),
      },
    },
  }
}

/* ---------- Saying where readings came from ---------- */

export function originLabel({ origin, edited }: Row): string {
  const fixed = edited ? ', corrected by hand' : ''
  switch (origin.kind) {
    case 'hand':
      return 'entered by hand'
    case 'live':
      return `read live by ${origin.model}${fixed}`
    case 'recorded':
      return `read by ${origin.model}, recorded ${origin.recordedAt.slice(0, 10)}${fixed}`
  }
}

/** One line for the main screen that matches how the confirmed readings were really made. */
export function originSummary(draft: Draft): string {
  const groups = new Map<string, number>()
  for (const s of draft.stills) groups.set(originLabel(s), (groups.get(originLabel(s)) ?? 0) + 1)
  const only = groups.size === 1 ? [...groups.keys()][0]! : null
  const photos = only ? `${only === 'entered by hand' ? 'Readings' : 'Photos'} ${only}` : `Photos: ${[...groups].map(([l, n]) => `${n} ${l}`).join('; ')}`
  const noteRow = draft.claims.find((c) => c.origin.kind !== 'hand')
  const same = noteRow && only === originLabel(noteRow)
  const note = noteRow && !same ? ` Note ${originLabel(noteRow)}.` : ''
  const ai = noteRow || draft.stills.some((s) => s.origin.kind !== 'hand')
  return `${same ? photos.replace('Photos', 'Photos and note') : photos}.${note}${ai ? ' Confirmed by a person.' : ''}`
}

import { z } from 'zod'
// The .js endings let Vercel's Node runtime resolve these files when api/read.ts imports them.
import { parseClock } from '../engine/time.js'

/* What a model may send back. The browser and api/read.ts both check replies against these. */

const isClock = (text: string) => {
  try {
    parseClock(text)
    return true
  } catch {
    return false
  }
}
const clock = z.string().refine(isClock, 'not an HH:MM:SS time').nullable()
const camera = z.enum(['desk', 'dock', 'unknown'])
const cannotSee = z
  .array(z.string())
  .describe('Facts about the case or the time that this photo does not show. Short phrases.')

export const NOT_VISIBLE = 'none visible'

export const stillReading = z.object({
  camera,
  timestamp: clock.describe('The clock printed on the photo as HH:MM:SS, or null if it cannot be read.'),
  marking: z
    .enum(['circle', 'stripes', 'triangle', 'star', 'square', 'diamond', 'cross', 'arrow', NOT_VISIBLE, 'other'])
    .describe(
      'The large marking on the case. If a symbol sits on a plain backing sticker, name the symbol, not the sticker. ' +
        'Use "none visible" when the face shown is plain.',
    ),
  otherMarking: z.string().nullable().describe('One or two words, only when marking is "other". Otherwise null.'),
  vanLabel: z.string().nullable().describe('The van or door name printed in the photo. Null if there is none.'),
  cannotSee,
})
export type StillReading = z.infer<typeof stillReading>

export const flashReading = z.object({
  camera,
  flashVisible: z.boolean().describe('True only if a light flash can be seen.'),
  earliest: clock.describe('Earliest HH:MM:SS the printed clock could be showing.'),
  latest: clock.describe('Latest HH:MM:SS it could be showing. Same as earliest when the clock is sharp.'),
  cannotSee,
})
export type FlashReading = z.infer<typeof flashReading>

export const noteReading = z.object({
  claims: z.array(
    z.object({
      caseWords: z.string().describe('The words used for the case, such as "stripes" or "projector".'),
      vanWords: z.string().describe('The words used for the van, such as "north".'),
      speaker: z.string().nullable().describe('Who said it, only if the note names them. Otherwise null.'),
      certainty: z.string().nullable().describe('Hedging words copied exactly, such as "I think". Otherwise null.'),
      quote: z.string().describe('The sentence that makes the claim, copied exactly from the note.'),
    }),
  ),
})
export type NoteReading = z.infer<typeof noteReading>

const plain = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase()

/** A model must quote the note, not rewrite it. Returns what is wrong, or null. */
export function misquote(note: string, { claims }: NoteReading): string | null {
  for (const c of claims) {
    for (const part of [c.quote, c.certainty, c.speaker, c.caseWords, c.vanWords]) {
      if (part !== null && (!plain(part) || !plain(note).includes(plain(part)))) {
        return `"${part}" is not in the note`
      }
    }
  }
  return null
}

export const SCHEMAS = { still: stillReading, flash: flashReading, note: noteReading }
export type Kind = keyof typeof SCHEMAS
export interface Readings {
  still: StillReading
  flash: FlashReading
  note: NoteReading
}

export const MAX_IMAGE_BYTES = 3_000_000
export const MAX_NOTE_CHARS = 500
export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp']

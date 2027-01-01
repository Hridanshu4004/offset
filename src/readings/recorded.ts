import { z } from 'zod'
import { noteReading, stillReading } from './schema'

/* Real AI replies saved by `npm run record`. There may be none, and then nothing is replayed. */

export const recording = z.object({
  model: z.string(),
  recordedAt: z.iso.datetime(),
  stills: z.record(z.string(), z.object({ sha256: z.string(), reading: stillReading })),
  note: z.object({ text: z.string(), reading: noteReading }).nullable(),
})
export type Recording = z.infer<typeof recording>

const files = import.meta.glob<unknown>('../recorded/*.json', { eager: true, import: 'default' })

export const recordings: Recording[] = Object.values(files)
  .map((f) => recording.parse(f))
  .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))

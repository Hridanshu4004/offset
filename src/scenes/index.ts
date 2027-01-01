import { z } from 'zod'
import { parseClock } from '../engine/time'
import type { Claim, Fact, Range, Scene } from '../engine/types'
import mainJson from './main.json'
import secondJson from './second-venue.json'

const clock = z.string().transform((text) => parseClock(text))
const rangeFact = z.object({
  value: z.object({ min: z.number().int(), max: z.number().int() }),
  basis: z.enum(['seen', 'stated', 'assumed']),
  source: z.string(),
})
const claim = z.object({
  caseId: z.string(),
  vanId: z.string(),
  speaker: z.string(),
  certainty: z.string(),
  quote: z.string(),
})
const sceneFile = z.object({
  id: z.string(),
  title: z.string(),
  fictional: z.boolean().optional(),
  departures: z.array(
    z.object({
      caseId: z.string(),
      label: z.string(),
      contents: z.string().optional(),
      time: clock,
      source: z.string(),
    }),
  ),
  arrivals: z.array(z.object({ vanId: z.string(), label: z.string(), time: clock, source: z.string() })),
  offset: rangeFact,
  trip: rangeFact,
  need: z.object({ vanId: z.string(), caseId: z.string() }),
  steps: z.array(
    z.object({ id: z.string(), label: z.string(), offset: rangeFact.optional(), claims: z.array(claim).optional() }),
  ),
})

/** A piece of evidence that arrives later. Steps build on the ones before them. */
export interface Step {
  id: string
  label: string
  offset?: Fact<Range> | undefined
  claims?: Claim[] | undefined
}

export interface SceneFile {
  scene: Scene
  steps: Step[]
}

export function loadScene(json: unknown): SceneFile {
  const { steps, departures, arrivals, ...rest } = sceneFile.parse(json)
  const seen = <T extends { time: number; source: string }>({ time, source, ...item }: T) => ({
    ...item,
    time: { value: time, basis: 'seen' as const, source },
  })
  return { scene: { ...rest, departures: departures.map(seen), arrivals: arrivals.map(seen) }, steps }
}

/** The scene as known once this step and every earlier one has arrived. */
export function sceneAtStep({ scene, steps }: SceneFile, stepId: string): Scene {
  const end = steps.findIndex((s) => s.id === stepId)
  if (end < 0) throw new Error(`Unknown step "${stepId}"`)
  return steps.slice(0, end + 1).reduce<Scene>(
    (s, step) => ({
      ...s,
      offset: step.offset ?? s.offset,
      claims: step.claims ? [...(s.claims ?? []), ...step.claims] : s.claims,
    }),
    scene,
  )
}

export const mainCase = loadScene(mainJson)
export const secondVenue = loadScene(secondJson)

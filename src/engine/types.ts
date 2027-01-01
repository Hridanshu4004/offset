/** How we know something: read from an image, said by a person, or assumed. */
export type Basis = 'seen' | 'stated' | 'assumed'

export interface Fact<T> {
  value: T
  basis: Basis
  source: string
}

/** Whole seconds, both ends included. */
export interface Range {
  min: number
  max: number
}

export interface Departure {
  caseId: string
  /** What the desk camera sees, such as "circle". */
  label: string
  /** What is inside, such as "projector". */
  contents?: string | undefined
  /** Seconds since midnight on the desk clock. */
  time: Fact<number>
}

export interface Arrival {
  vanId: string
  label: string
  /** Seconds since midnight on the dock clock. */
  time: Fact<number>
}

export interface Pairing {
  caseId: string
  vanId: string
}

/** Something a person said. It is compared with the result and never removes a route. */
export interface Claim extends Pairing {
  speaker: string
  /** The speaker's own certainty wording, such as "I think". */
  certainty: string
  quote: string
}

export interface Scene {
  id: string
  title: string
  fictional?: boolean | undefined
  departures: Departure[]
  arrivals: Arrival[]
  /** How far the dock clock runs ahead of the desk clock. One fixed value in this range. */
  offset: Fact<Range>
  trip: Fact<Range>
  tripByCase?: Record<string, Fact<Range>> | undefined
  need: Pairing
  /** A marking actually read inside a van. Unlike a claim, this does restrict routes. */
  sightings?: Fact<Pairing>[] | undefined
  claims?: Claim[] | undefined
}

export interface Trip extends Pairing {
  seconds: number
  limits: Range
}

export interface Route {
  id: string
  pairs: Pairing[]
}

export type Failure =
  | (Pairing & { kind: 'too_fast' | 'too_slow'; seconds: number; limit: number })
  | (Pairing & { kind: 'contradicts_sighting'; seenCaseId: string })

/** One offset combined with one route, checked. */
export interface Possibility {
  offset: number
  route: Route
  trips: Trip[]
  possible: boolean
  failures: Failure[]
}

export interface RouteSummary {
  route: Route
  possibleOffsets: number[]
}

export interface Solution {
  scene: Scene
  possibilities: Possibility[]
  survivors: Possibility[]
  routes: RouteSummary[]
}

export type VerdictKind = 'LET_IT_GO' | 'RECALL' | 'CHECK_FIRST' | 'CONFLICT'

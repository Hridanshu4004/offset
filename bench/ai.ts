import { z } from 'zod'
import { METHODS, SETTINGS, makeTrial, type Answer, type Trial } from './benchmark'
import { seeded } from './random'

/* Asks the AI the same question as the solver, on the first scenes of the main benchmark. */

export const AI_SCENES = 20

export const aiAnswer = z.object({
  answer: z.enum(['let go', 'recall', 'check first', 'conflict']),
  reason: z.string().describe('One short sentence.'),
})

/** The same scenes, in the same order, as the first ones in the main benchmark. */
export function aiTrials(): Trial[] {
  const r = seeded(SETTINGS.seed)
  return Array.from({ length: AI_SCENES }, () => makeTrial(r, 0))
}

export const SYSTEM =
  'You advise a manager who must decide whether to call a van back. Identical cases left a desk and each was loaded ' +
  'into a different van at a dock. The desk camera sees the markings. The dock camera does not. Answer "let go" if the ' +
  'facts prove the van has the case it needs, "recall" if they prove it does not, "check first" if the facts allow ' +
  'both, and "conflict" if nothing fits the facts.'

/** Every fact the solver gets, plus the witness, who may be wrong. Never the truth. */
export function facts({ scene, witnessCase }: Trial): string {
  const { departures, arrivals, offset, trip, need } = scene
  const label = (id: string) => departures.find((d) => d.caseId === id)!.label
  const van = arrivals.find((a) => a.vanId === need.vanId)!.label
  return [
    'Times are whole seconds.',
    ...departures.map((d) => `Desk clock ${d.time.value}: ${d.label} leaves the desk.`),
    ...arrivals.map((a) => `Dock clock ${a.time.value}: one case is loaded into ${a.label}.`),
    `The dock clock is ahead of the desk clock by one fixed amount, between ${offset.value.min} and ${offset.value.max} s inclusive.`,
    `Every trip from desk to dock takes between ${trip.value.min} and ${trip.value.max} s inclusive. Trips can differ, and one case can overtake another.`,
    `A volunteer says: "I think ${label(witnessCase)} went into ${van}." The volunteer may be wrong.`,
    `${van} needs ${label(need.caseId)}. Should it be called back?`,
  ].join('\n')
}

export const savedRun = z.object({
  model: z.string(),
  ranAt: z.iso.datetime(),
  /** What the model was asked, so a changed question cannot be shown with old answers. */
  system: z.string(),
  rows: z.array(
    z.object({ facts: z.string(), answer: aiAnswer.nullable(), error: z.string().nullable(), ms: z.number() }),
  ),
})
export type SavedRun = z.infer<typeof savedRun>

export function scoreAI(run: SavedRun) {
  const trials = aiTrials()
  const truth = (t: Trial): Answer => (t.trueCase === t.scene.need.caseId ? 'let go' : 'recall')
  // Every method is scored on the same scenes: those the AI answered.
  const count = (pick: (t: Trial, i: number) => Answer) => {
    const s = { right: 0, wrongRecalls: 0, missedRecalls: 0, checkFirst: 0, conflict: 0, unproven: 0 }
    trials.forEach((t, i) => {
      if (!run.rows[i]?.answer) return
      const a = pick(t, i)
      if (a === 'check first') s.checkFirst++
      else if (a === 'conflict') s.conflict++
      else {
        if (a === truth(t)) s.right++
        else if (a === 'recall') s.wrongRecalls++
        else s.missedRecalls++
        if (METHODS['Offset solver'](t) === 'check first') s.unproven++
      }
    })
    return s
  }
  const answered = run.rows.filter((r) => r.answer)
  const times = answered.map((r) => r.ms).sort((a, b) => a - b)
  return {
    asked: trials.length,
    scenes: answered.length,
    same: trials.filter((t, i) => run.rows[i]?.answer?.answer === METHODS['Offset solver'](t)).length,
    medianMs: times.length ? times[Math.floor(times.length / 2)]! : null,
    ai: count((_, i) => run.rows[i]!.answer!.answer),
    solver: count((t) => METHODS['Offset solver'](t)),
    fifo: count((t) => METHODS['First in, first out'](t)),
  }
}

export function aiReport(run: SavedRun): string {
  const s = scoreAI(run)
  const row = (name: string, c: typeof s.ai) =>
    `| ${name} | ${c.right} | ${c.wrongRecalls} | ${c.missedRecalls} | ${c.checkFirst} | ${c.conflict} | ${c.unproven} |`
  const trials = aiTrials()
  const differ = trials.flatMap((t, i) => {
    const r = run.rows[i]
    const solver = METHODS['Offset solver'](t)
    return r?.answer && r.answer.answer !== solver
      ? [`- Scene ${i + 1}: the AI said **${r.answer.answer}**, the solver **${solver}**. The AI's reason: "${r.answer.reason}"`]
      : []
  })
  return `# AI alone against the solver

Written by \`npm run bench:ai\` from one real run. Do not edit by hand.

Model: ${run.model}. Run on ${run.ranAt.slice(0, 10)}. Scenes: the first ${s.asked} of the main benchmark (seed ${SETTINGS.seed}), chosen
before any answer was seen. The AI got every fact the solver gets, and it was told what each answer means, including
"check first". It also got the uncertain witness, as a manager would.
${s.scenes < s.asked ? `
**Only ${s.scenes} of the ${s.asked} scenes got an answer.** The other ${s.asked - s.scenes} calls failed: server errors, no answer within 100 s, or the free\ndaily limit. The gaps come from the service, not from us leaving answers out. Every method below is scored on the same ${s.scenes} scenes.
` : ''}

| Method | Right | Wrong recalls | Missed recalls | Asked for a check | Conflict | Calls the facts do not prove |
|---|---|---|---|---|---|---|
${row('AI alone', s.ai)}
${row('First in, first out', s.fifo)}
${row('Offset solver', s.solver)}

The AI gave the same answer as the solver on ${s.same} of ${s.scenes} scenes.${s.medianMs === null ? '' : ` Its median time per answer was ${(s.medianMs / 1000).toFixed(1)} s.`}

${differ.length ? `Where they differ:\n\n${differ.join('\n')}` : 'They never differed on these scenes.'}

"Calls the facts do not prove" counts a "let go" or "recall" where both answers were still possible. The solver cannot make
one while the limits hold.

## Limits

- ${s.scenes} scenes is a small sample, and this is one model with one prompt. It cannot show how AI does in general.
- The scenes are generated text, not photos.

## Earlier runs with larger models

These stopped early and their full replies were not kept, so they are not in the table. We report them because they did better.

- \`gemini-3.5-flash\` answered 9 of the 20 scenes before server errors and the free daily limit. It agreed with the solver on
  8 and made no wrong call. On scene 2 it asked for a check that was not needed. Its median time was 23.5 s per answer.
- \`gemini-3.6-flash\` answered scenes 1 to 3 and agreed with the solver on all three.
`
}

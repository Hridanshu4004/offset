// Not named ai.mjs: an import of "./ai" would pick that file over ai.ts and make real calls.
// `npm run bench:ai` asks the real model about 20 scenes and saves every answer as it came.
// `npm run bench:ai -- --report` rebuilds the report from the saved answers without calling anyone.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { loadEnv, runnerImport } from 'vite'

const SAVED = 'bench/ai.json'
/** Free accounts allow only a few calls a minute. */
const PAUSE_MS = 5000
const { module: bench } = await runnerImport('/bench/ai.ts')

if (!process.argv.includes('--report')) {
  const env = loadEnv('development', process.cwd(), '')
  for (const name of ['OFFSET_VISION_MODEL', 'OPENAI_API_KEY', 'MISTRAL_API_KEY', 'GEMINI_API_KEY']) process.env[name] ??= env[name] ?? ''
  if (process.env.OFFSET_VISION_MODEL.includes(',')) {
    console.error('Saved results must come from one model. Set OFFSET_VISION_MODEL to a single model for this run.')
    process.exit(1)
  }
  const { module: api } = await runnerImport('/api/read.ts')
  const { model } = await api.GET().json()
  if (!model) throw new Error('No AI key is set, so nothing was run.')

  const todo = bench.aiTrials().map((t) => bench.facts(t))
  // Answers already given by this model to exactly these questions are kept, never asked again.
  const old = existsSync(SAVED) ? JSON.parse(readFileSync(SAVED, 'utf8')) : null
  const keep = old?.model === model && old.system === bench.SYSTEM ? old.rows : []
  const rows = todo.map((text, i) => (keep[i]?.facts === text && keep[i].answer ? keep[i] : null))
  const save = () => {
    const all = todo.map((text, i) => rows[i] ?? { facts: text, answer: null, error: 'not asked yet', ms: 0 })
    const run = { model, ranAt: new Date().toISOString(), system: bench.SYSTEM, rows: all }
    writeFileSync(SAVED, `${JSON.stringify(run, null, 2)}\n`)
  }
  const ask = async (text, i) => {
    const from = Date.now()
    try {
      const answer = await api.askForBenchmark({ name: 'advice', system: bench.SYSTEM, schema: bench.aiAnswer, text })
      rows[i] = { facts: text, answer, error: null, ms: Date.now() - from }
    } catch (e) {
      rows[i] = { facts: text, answer: null, error: e.message, ms: Date.now() - from }
    }
    console.log(i + 1, rows[i].answer?.answer ?? rows[i].error, rows[i].ms, 'ms')
    save()
  }
  // Starts are spaced out. A failed call is left as a gap, and running this again asks only the gaps.
  const running = []
  for (const [i, text] of todo.entries()) {
    if (rows[i]) continue
    running.push(ask(text, i))
    await new Promise((r) => setTimeout(r, PAUSE_MS))
  }
  await Promise.all(running)
}
if (!existsSync(SAVED)) throw new Error('There are no saved answers yet.')
const text = bench.aiReport(bench.savedRun.parse(JSON.parse(readFileSync(SAVED, 'utf8'))))
writeFileSync('bench/AI.md', text)
console.log(text)

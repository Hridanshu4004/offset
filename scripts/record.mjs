// Saves real AI replies for the official photos and the volunteer's note.
// Run `npm run record` with a key in .env. It writes src/recorded/readings.json
// exactly as the model replied, mistakes included, and writes nothing if every call fails.
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { loadEnv, runnerImport } from 'vite'

const env = loadEnv('development', process.cwd(), '')
for (const name of ['OFFSET_VISION_MODEL', 'OPENAI_API_KEY', 'MISTRAL_API_KEY']) process.env[name] ??= env[name] ?? ''

const { module: api } = await runnerImport('/api/read.ts')
const { module: scenes } = await runnerImport('/src/scenes/index.ts')
const { module: drafts } = await runnerImport('/src/readings/draft.ts')
const { module: compare } = await runnerImport('/src/readings/compare.ts')
const correct = drafts.handDraft(scenes.mainCase, {})
const { model } = await api.GET().json()
if (!model) {
  console.error('No AI key is set, so nothing was recorded. Fill in .env first (see .env.example).')
  process.exit(1)
}

async function read(body) {
  const request = new Request('http://localhost/api/read', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  const reply = await api.POST(request)
  const data = await reply.json()
  if (!reply.ok) throw new Error(data.error)
  return data.reading
}

const stills = {}
let failures = 0
for (const file of readdirSync('stills').filter((f) => f.endsWith('.png'))) {
  const bytes = readFileSync(`stills/${file}`)
  try {
    const reading = await read({ kind: 'still', image: `data:image/png;base64,${bytes.toString('base64')}` })
    stills[file.replace('.png', '')] = { sha256: createHash('sha256').update(bytes).digest('hex'), reading }
    console.log(`\n${file}`)
    console.table(compare.compareStill(correct.stills.find((s) => file === `${s.id}.png`), reading))
    console.log('Cannot see:', reading.cannotSee.join('; ') || '(nothing listed)')
  } catch (e) {
    failures++
    console.error(`${file}: ${e.message}`)
  }
}

let note = null
const text = correct.note
try {
  note = { text, reading: await read({ kind: 'note', text }) }
  console.log(`\nnote: ${text}\nread as: ${JSON.stringify(note.reading.claims)}`)
} catch (e) {
  failures++
  console.error(`note: ${e.message}`)
}

if (Object.keys(stills).length || note) {
  const out = { model, recordedAt: new Date().toISOString(), stills, note }
  writeFileSync('src/recorded/readings.json', `${JSON.stringify(out, null, 2)}\n`)
  console.log('Saved src/recorded/readings.json')
}
if (failures) process.exitCode = 1

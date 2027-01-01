// Saves real AI replies for the official photos and the volunteer's note.
// Run `npm run record` with a key in .env. It writes src/recorded/readings.json
// exactly as the model replied, mistakes included, and writes nothing if every call fails.
// Photos the same model has already read are kept, so a second run only fills the gaps.
// Use `npm run record -- --all` to read everything again.
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { loadEnv, runnerImport } from 'vite'

const env = loadEnv('development', process.cwd(), '')
for (const name of ['OFFSET_VISION_MODEL', 'OPENAI_API_KEY', 'MISTRAL_API_KEY', 'GEMINI_API_KEY']) process.env[name] ??= env[name] ?? ''

if (process.env.OFFSET_VISION_MODEL.includes(',')) {
  console.error('Saved results must come from one model. Set OFFSET_VISION_MODEL to a single model for this run.')
  process.exit(1)
}

const { module: api } = await runnerImport('/api/read.ts')
const { module: scenes } = await runnerImport('/src/scenes/index.ts')
const { module: drafts } = await runnerImport('/src/readings/draft.ts')
const { module: compare } = await runnerImport('/src/readings/compare.ts')
const correct = drafts.handDraft(scenes.mainCase, {})
const correctStills = [...correct.stills, ...drafts.handDraft(scenes.secondVenue, {}).stills]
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

const OUT = 'src/recorded/readings.json'
const saved = existsSync(OUT) && !process.argv.includes('--all') ? JSON.parse(readFileSync(OUT, 'utf8')) : null
const before = saved?.model === model ? saved : null
const stills = {}
const flash = {}
let failures = 0
const photos = ['stills', 'stills-second-venue'].flatMap((dir) =>
  readdirSync(dir).filter((f) => f.endsWith('.png')).map((file) => ({ dir, file })),
)
for (const { dir, file } of photos) {
  const bytes = readFileSync(`${dir}/${file}`)
  const kind = file.startsWith('flash-') ? 'flash' : 'still'
  const sha256 = createHash('sha256').update(bytes).digest('hex')
  const old = before?.[kind === 'flash' ? 'flash' : 'stills']?.[file.replace('.png', '')]
  try {
    const reading = old?.sha256 === sha256 ? old.reading : await read({ kind, image: `data:image/png;base64,${bytes.toString('base64')}` })
    const entry = { sha256, reading }
    console.log(`\n${file}`)
    if (kind === 'flash') {
      flash[file.replace('.png', '')] = entry
      console.log(JSON.stringify(reading))
      continue
    }
    stills[file.replace('.png', '')] = entry
    console.table(compare.compareStill(correctStills.find((s) => file === `${s.id}.png`), reading))
    console.log('Cannot see:', reading.cannotSee.join('; ') || '(nothing listed)')
  } catch (e) {
    failures++
    console.error(`${file}: ${e.message}`)
  }
}

let note = null
const text = correct.note
try {
  note = before?.note?.text === text ? before.note : { text, reading: await read({ kind: 'note', text }) }
  console.log(`\nnote: ${text}\nread as: ${JSON.stringify(note.reading.claims)}`)
} catch (e) {
  failures++
  console.error(`note: ${e.message}`)
}

if (Object.keys(stills).length || note) {
  const out = { model, recordedAt: new Date().toISOString(), stills, flash, note }
  writeFileSync(OUT, `${JSON.stringify(out, null, 2)}\n`)
  console.log('Saved src/recorded/readings.json')
}
if (failures) process.exitCode = 1

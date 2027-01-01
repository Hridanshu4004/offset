import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import type { NoteReading, StillReading } from '../src/readings/schema'

// The provider is always a stub here. These replies are made up for tests and are never shown in the app.

const KEY = 'test-key-not-real'
const PNG = `data:image/png;base64,${readFileSync('stills/dock-160223.png').toString('base64')}`
const dock: StillReading = {
  camera: 'dock',
  timestamp: '16:02:23',
  marking: 'none visible',
  otherMarking: null,
  vanLabel: 'NORTH',
  cannotSee: ['which case this is'],
}
const NOTE = 'I think the stripes went north.'
const note: NoteReading = {
  claims: [{ caseWords: 'stripes', vanWords: 'north', speaker: null, certainty: 'I think', quote: NOTE }],
}

const openai = (value: unknown) =>
  Response.json({
    status: 'completed',
    output: [
      { type: 'reasoning', summary: [] },
      { type: 'message', content: [{ type: 'output_text', text: JSON.stringify(value) }] },
    ],
  })
const mistral = (value: unknown) => Response.json({ choices: [{ message: { content: JSON.stringify(value) } }] })

const provider = vi.fn<typeof fetch>()
let api: typeof import('../api/read')

beforeEach(async () => {
  vi.resetModules() // a fresh rate limiter for each test
  provider.mockReset()
  vi.stubGlobal('fetch', provider)
  vi.stubEnv('OFFSET_VISION_MODEL', 'openai:test-model')
  vi.stubEnv('OPENAI_API_KEY', KEY)
  vi.stubEnv('MISTRAL_API_KEY', '')
  vi.stubEnv('GEMINI_API_KEY', '')
  api = await import('../api/read')
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

async function post(body: unknown, headers: Record<string, string> = {}) {
  const r = await api.POST(
    new Request('http://localhost/api/read', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  )
  return { status: r.status, body: await r.json() }
}
const sent = (call = 0) => JSON.parse(provider.mock.calls[call]![1]!.body as string)

describe('no key', () => {
  test.each([
    ['', KEY],
    ['openai:test-model', ''],
    ['someone-else:test-model', KEY],
    ['test-model', KEY],
  ])('model %j: says live reading is off and calls nobody', async (model, key) => {
    vi.stubEnv('OFFSET_VISION_MODEL', model)
    vi.stubEnv('OPENAI_API_KEY', key)
    expect(await api.GET().json()).toEqual({ model: null })
    expect((await post({ kind: 'still', image: PNG })).status).toBe(503)
    expect(provider).not.toHaveBeenCalled()
  })
})

describe('reading', () => {
  test('OpenAI: sends one photo with a strict schema and returns the checked reading', async () => {
    provider.mockResolvedValueOnce(openai(dock))
    expect(await post({ kind: 'still', image: PNG })).toEqual({
      status: 200,
      body: { model: 'test-model', reading: dock },
    })
    expect(provider.mock.calls[0]![0]).toBe('https://api.openai.com/v1/responses')
    const body = sent()
    expect(body.store).toBe(false)
    expect(body.input[0].content).toEqual([{ type: 'input_image', image_url: PNG, detail: 'high' }])
    expect(body.text.format).toMatchObject({ type: 'json_schema', strict: true })
    const { schema } = body.text.format
    expect(schema.additionalProperties).toBe(false)
    expect(schema.required.sort()).toEqual(Object.keys(schema.properties).sort())
  })

  test('Mistral: uses its own request and reply shape', async () => {
    vi.stubEnv('OFFSET_VISION_MODEL', 'mistral:test-model')
    vi.stubEnv('MISTRAL_API_KEY', KEY)
    provider.mockResolvedValueOnce(mistral(dock))
    expect((await post({ kind: 'still', image: PNG })).body.reading).toEqual(dock)
    expect(provider.mock.calls[0]![0]).toBe('https://api.mistral.ai/v1/chat/completions')
    expect(sent().messages[1].content).toEqual([{ type: 'image_url', image_url: PNG }])
    expect(sent().response_format.json_schema.strict).toBe(true)
  })

  describe('Gemini', () => {
    const gemini = (value: unknown, finishReason = 'STOP') =>
      Response.json({
        candidates: [
          { finishReason, content: { parts: [{ text: 'thinking', thought: true }, { text: JSON.stringify(value) }] } },
        ],
      })
    beforeEach(() => {
      vi.stubEnv('OFFSET_VISION_MODEL', 'gemini:test-model')
      vi.stubEnv('GEMINI_API_KEY', KEY)
    })

    test('sends the photo as bytes and the key in a header, never in the address', async () => {
      provider.mockResolvedValueOnce(gemini(dock))
      expect((await post({ kind: 'still', image: PNG })).body).toEqual({ model: 'test-model', reading: dock })
      const [url, init] = provider.mock.calls[0]!
      expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/models/test-model:generateContent')
      expect(new Headers(init!.headers).get('x-goog-api-key')).toBe(KEY)
      expect(sent().contents[0].parts).toEqual([{ inlineData: { mimeType: 'image/png', data: PNG.split(',')[1] } }])
      expect(sent().generationConfig.responseJsonSchema.additionalProperties).toBe(false)
    })

    test('an answer that was cut off is not used', async () => {
      provider.mockImplementation(async () => gemini(dock, 'MAX_TOKENS'))
      expect((await post({ kind: 'still', image: PNG })).status).toBe(502)
    })

    test('a model name cannot change the address', async () => {
      vi.stubEnv('OFFSET_VISION_MODEL', 'gemini:../../evil?x=')
      expect(await api.GET().json()).toEqual({ model: null })
    })
  })

  test('a marking claimed on a dock photo is passed on unchanged, so the user can see it', async () => {
    provider.mockResolvedValueOnce(openai({ ...dock, marking: 'circle' }))
    expect((await post({ kind: 'still', image: PNG })).body.reading.marking).toBe('circle')
  })

  test('the prompt never contains the answer', async () => {
    provider.mockResolvedValueOnce(openai(dock))
    await post({ kind: 'still', image: PNG })
    expect(sent().instructions).not.toMatch(/north|south|projector|mixer|16:02/i)
  })
})

describe('two models', () => {
  beforeEach(() => {
    vi.stubEnv('OFFSET_VISION_MODEL', 'mistral:first, openai:second')
    vi.stubEnv('MISTRAL_API_KEY', KEY)
  })

  test('the first is used when it works', async () => {
    provider.mockResolvedValueOnce(mistral(dock))
    expect((await post({ kind: 'still', image: PNG })).body).toEqual({ model: 'first', reading: dock })
    expect(provider).toHaveBeenCalledTimes(1)
  })

  test.each([401, 402, 403, 429, 500])('the second answers, under its own name, when the first returns %i', async (status) => {
    provider.mockResolvedValueOnce(Response.json({}, { status })).mockResolvedValueOnce(openai(dock))
    expect((await post({ kind: 'still', image: PNG })).body).toEqual({ model: 'second', reading: dock })
    expect(provider).toHaveBeenCalledTimes(2)
  })

  test('a model without a key is skipped, and both are named when both can be tried', async () => {
    expect(await api.GET().json()).toEqual({ model: 'first, then second' })
    vi.stubEnv('MISTRAL_API_KEY', '')
    expect(await api.GET().json()).toEqual({ model: 'second' })
  })

  test('if both fail, nothing is invented', async () => {
    provider.mockImplementation(async () => Response.json({}, { status: 402 }))
    const r = await post({ kind: 'still', image: PNG })
    expect(r.status).toBe(502)
    expect(r.body.reading).toBeUndefined()
  })
})

describe('retry', () => {
  test.each([
    ['a broken time', { ...dock, timestamp: '16:99:00' }],
    ['an unknown marking', { ...dock, marking: 'hexagon' }],
    ['a missing field', { camera: 'dock' }],
  ])('%s is retried once, and the second answer is used', async (_, wrong) => {
    provider.mockResolvedValueOnce(openai(wrong)).mockResolvedValueOnce(openai(dock))
    expect((await post({ kind: 'still', image: PNG })).body.reading).toEqual(dock)
    expect(provider).toHaveBeenCalledTimes(2)
  })

  test('gives up after the second bad answer', async () => {
    provider.mockImplementation(async () => openai({ nonsense: true }))
    const r = await post({ kind: 'still', image: PNG })
    expect(r.status).toBe(502)
    expect(r.body.reading).toBeUndefined()
    expect(provider).toHaveBeenCalledTimes(2)
  })

  test('a note reading that rewrites the note is rejected', async () => {
    const claim = { ...note.claims[0]!, quote: 'The stripes went north.', certainty: 'definitely' }
    provider.mockImplementation(async () => openai({ claims: [claim] }))
    expect((await post({ kind: 'note', text: NOTE })).status).toBe(502)
    expect(provider).toHaveBeenCalledTimes(2)
  })

  test('a faithful note reading is accepted first time', async () => {
    provider.mockResolvedValueOnce(openai(note))
    expect((await post({ kind: 'note', text: NOTE })).body.reading).toEqual(note)
    expect(provider).toHaveBeenCalledTimes(1)
  })

  test('a network failure is retried, a refusal is not', async () => {
    provider.mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce(openai(dock))
    expect((await post({ kind: 'still', image: PNG })).status).toBe(200)
    provider.mockReset()
    provider.mockResolvedValueOnce(
      Response.json({ output: [{ type: 'message', content: [{ type: 'refusal', refusal: 'no' }] }] }),
    )
    expect((await post({ kind: 'still', image: PNG })).status).toBe(502)
    expect(provider).toHaveBeenCalledTimes(1)
  })
})

test.each([
  [401, 'The AI provider did not accept the server key.'],
  [402, 'The AI account has no usage available, so nothing was read.'],
  [403, 'This AI account is not allowed to use the chosen model.'],
])('account problem %i is said plainly and not retried', async (status, error) => {
  provider.mockResolvedValueOnce(Response.json({}, { status }))
  expect(await post({ kind: 'still', image: PNG })).toEqual({ status: 502, body: { error } })
  expect(provider).toHaveBeenCalledTimes(1)
})

describe('limits and privacy', () => {
  const big = `data:image/png;base64,${Buffer.alloc(3_000_003, 1).toString('base64')}`
  test.each([
    ['a file that is not an image', { kind: 'still', image: `data:image/png;base64,${btoa('hello there')}` }, 415],
    ['a type we do not accept', { kind: 'still', image: `data:image/gif;base64,${btoa('GIF89a')}` }, 415],
    ['a web address instead of a photo', { kind: 'still', image: 'https://example.com/a.png' }, 415],
    ['a photo over 3 MB', { kind: 'still', image: big }, 413],
    ['a note that is too long', { kind: 'note', text: 'x'.repeat(501) }, 400],
    ['an empty note', { kind: 'note', text: '  ' }, 400],
    ['an unknown kind', { kind: 'verdict', text: 'x' }, 400],
    ['broken JSON', '{', 400],
  ])('%s is refused before any AI call', async (_, body, status) => {
    expect((await post(body)).status).toBe(status)
    expect(provider).not.toHaveBeenCalled()
  })

  test('posts that are not JSON are refused, which also blocks other websites', async () => {
    expect((await post({ kind: 'note', text: NOTE }, { 'content-type': 'text/plain' })).status).toBe(415)
  })

  test('one address gets 20 readings a minute, and others are unaffected', async () => {
    provider.mockImplementation(async () => openai(note))
    const from = (ip: string) => post({ kind: 'note', text: NOTE }, { 'x-forwarded-for': ip })
    for (let i = 0; i < 20; i++) expect((await from('1.1.1.1')).status).toBe(200)
    expect((await from('1.1.1.1')).status).toBe(429)
    expect((await from('2.2.2.2')).status).toBe(200)
  })

  test('the key and the provider error text never come back, and nothing is logged', async () => {
    const logs = (['log', 'info', 'warn', 'error'] as const).map((m) => vi.spyOn(console, m))
    for (const status of [400, 401, 402, 403, 429, 500]) {
      provider.mockImplementation(async () => new Response(`bad key ${KEY}`, { status }))
      const r = await post({ kind: 'still', image: PNG })
      expect(r.status).toBe(502)
      expect(JSON.stringify(r.body)).not.toContain(KEY)
      expect(JSON.stringify(r.body)).not.toContain('bad key')
    }
    for (const log of logs) expect(log).not.toHaveBeenCalled()
  })
})

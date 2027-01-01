import react from '@vitejs/plugin-react'
import { loadEnv, type Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

const SERVER_ONLY = ['OFFSET_VISION_MODEL', 'OPENAI_API_KEY', 'MISTRAL_API_KEY', 'GEMINI_API_KEY']

/** On Vercel, api/read.ts runs by itself. This serves the same file in `npm run dev`. */
const localApi: Plugin = {
  name: 'local-api',
  configureServer(server) {
    if (process.env.VITEST) return // tests must never see a real key
    const env = loadEnv(server.config.mode, server.config.root, '')
    for (const name of SERVER_ONLY) process.env[name] ??= env[name] ?? ''

    server.middlewares.use('/api/read', async (req, res) => {
      try {
        const api = (await server.ssrLoadModule('/api/read.ts')) as typeof import('./api/read')
        const chunks: Buffer[] = []
        for await (const chunk of req) chunks.push(chunk as Buffer)
        const headers = { 'content-type': req.headers['content-type'] ?? '' }
        const url = 'http://localhost/api/read'
        const reply =
          req.method === 'POST'
            ? await api.POST(new Request(url, { method: 'POST', headers, body: Buffer.concat(chunks) }))
            : api.GET()
        res.writeHead(reply.status, { 'content-type': 'application/json' }).end(await reply.text())
      } catch {
        res.writeHead(500, { 'content-type': 'application/json' }).end('{"error":"The local API failed."}')
      }
    })
  },
}

export default defineConfig({
  plugins: [react(), localApi],
  test: { include: ['tests/**/*.test.ts'] },
})

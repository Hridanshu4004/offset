import { z } from 'zod'
import { IMAGE_TYPES, MAX_IMAGE_BYTES, SCHEMAS, type Kind, type Readings } from './schema'

/* Browser side of api/read.ts. It knows the model's name, never the key. */

/** The model that can read live, or null when there is no key or no server. */
export async function liveModel(): Promise<string | null> {
  try {
    const r = await fetch('/api/read')
    return r.ok ? z.object({ model: z.string().nullable() }).parse(await r.json()).model : null
  } catch {
    return null
  }
}

export async function readWithAI<K extends Kind>(
  kind: K,
  payload: K extends 'note' ? { text: string } : { image: string },
): Promise<{ model: string; reading: Readings[K] }> {
  let response: Response
  try {
    response = await fetch('/api/read', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ kind, ...payload }),
    })
  } catch {
    throw new Error('Could not reach the server.')
  }
  const body: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const told = z.object({ error: z.string() }).safeParse(body)
    throw new Error(told.success ? told.data.error : 'The reading failed.')
  }
  const reply = z.object({ model: z.string(), reading: SCHEMAS[kind] }).safeParse(body)
  if (!reply.success) throw new Error('The reading came back in the wrong form.')
  return reply.data as { model: string; reading: Readings[K] }
}

export function toDataUrl(file: Blob): Promise<string> {
  if (!IMAGE_TYPES.includes(file.type)) return Promise.reject(new Error('Use a PNG, JPEG or WebP photo.'))
  if (file.size > MAX_IMAGE_BYTES) return Promise.reject(new Error('The photo is larger than 3 MB.'))
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(new Error('The photo could not be opened.'))
    reader.readAsDataURL(file)
  })
}

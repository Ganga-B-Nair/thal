// Every call to Sarvam goes through this file. It runs only on the server,
// so the key never reaches the browser, the Android app or the repo.
// API formats: https://docs.sarvam.ai/llms.txt

const BASE = () => process.env.SARVAM_BASE_URL || 'https://api.sarvam.ai'

export const MODELS = {
  chat: 'sarvam-105b',
  prism: 'sarvam-prism',
  tts: 'bulbul:v4-flash',
  stt: 'saaras:v4',
  translate: 'mayura:v1',
} as const

export class SarvamError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message)
  }
}

function key(): string {
  const k = process.env.SARVAM_API_KEY?.trim()
  if (!k) throw new SarvamError(503, 'no_key', 'SARVAM_API_KEY is not set on the server')
  return k
}

async function call(path: string, init: RequestInit, attempt = 0): Promise<any> {
  const res = await fetch(BASE() + path, {
    ...init,
    headers: { 'api-subscription-key': key(), ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(55_000),
  })
  if (res.ok) return res.json()
  // Only overload and rate limits are worth one retry. A 402 (no credits) never is.
  if ((res.status === 429 || res.status === 503) && attempt === 0) {
    const wait = Math.min(Number(res.headers.get('retry-after')) || 2, 5)
    await new Promise((r) => setTimeout(r, wait * 1000))
    return call(path, init, 1)
  }
  const body: any = await res.json().catch(() => null)
  const err = body?.error ?? body
  throw new SarvamError(res.status, err?.code ?? 'sarvam_error', err?.message ?? `Sarvam returned ${res.status}`)
}

const postJson = (path: string, body: unknown) =>
  call(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

/** Sarvam 105B with output constrained to a JSON schema. Reasoning is off: it is billed as output. */
export async function chatJson<T>(opts: {
  system: string
  user: string
  name: string
  properties: Record<string, unknown>
  maxTokens: number
  temperature?: number
}): Promise<{ data: T; rupees: number }> {
  const r = await postJson('/v2/chat/completions', {
    model: MODELS.chat,
    messages: [
      { role: 'system', content: opts.system },
      { role: 'user', content: opts.user },
    ],
    reasoning_effort: null,
    temperature: opts.temperature ?? 0.2,
    max_tokens: opts.maxTokens,
    response_format: {
      type: 'json_schema',
      json_schema: {
        name: opts.name,
        strict: true,
        schema: {
          type: 'object',
          properties: opts.properties,
          required: Object.keys(opts.properties),
          additionalProperties: false,
        },
      },
    },
  })
  const u = r.usage ?? {}
  const rupees = ((u.prompt_tokens ?? 0) * 10 + (u.completion_tokens ?? 0) * 25) / 1e6
  const text = r.choices?.[0]?.message?.content
  try {
    return { data: JSON.parse(text) as T, rupees }
  } catch {
    throw new SarvamError(502, 'bad_json', 'Sarvam 105B did not return a complete answer')
  }
}

export type PrismQuestion =
  | { type: 'score'; instructions: string; criteria: string[] }
  | { type: 'noul'; instructions: string }

/** Sarvam Prism: typed questions in, probabilities out. No text to parse. */
export async function decide(state: unknown, questions: Record<string, PrismQuestion>) {
  const r = await postJson('/v2/systemone', { model: MODELS.prism, state, questions })
  return {
    answers: r.answers as Record<string, { noul?: number; score?: number; probabilities?: Record<string, number> }>,
    rupees: ((r.usage?.input_tokens ?? 0) * 4) / 1e6,
  }
}

/** Mayura: everyday, spoken-style translation. */
export async function translate(input: string, target: string) {
  const text = input.slice(0, 1000)
  const r = await postJson('/translate', {
    input: text,
    source_language_code: 'en-IN',
    target_language_code: target,
    model: MODELS.translate,
    mode: 'modern-colloquial',
  })
  return { text: r.translated_text as string, rupees: (text.length * 2) / 1000 }
}

/** Bulbul: text to an mp3, as base64. */
export async function speak(text: string, lang: string, speaker: string | undefined, pace: number) {
  const r = await postJson('/text-to-speech', {
    text,
    language_code: lang,
    model: MODELS.tts,
    ...(speaker ? { speaker } : {}),
    pace,
    output_audio_codec: 'mp3',
  })
  return { audio: r.audios[0] as string, rupees: (text.length * 2) / 1000 }
}

/** Saaras: a clip of up to 30 seconds to text, in the language spoken. */
export async function transcribe(clip: File, keyterms: string[]) {
  const f = new FormData()
  f.append('file', clip, clip.name || 'clip.webm')
  f.append('model', MODELS.stt)
  f.append('mode', 'transcribe')
  f.append('language_code', 'unknown')
  for (const k of keyterms.slice(0, 10)) f.append('keyterms', k.slice(0, 64))
  const r = await call('/speech-to-text', { method: 'POST', body: f })
  // The response has no duration, so record the most a clip can cost: 30 seconds.
  return { text: r.transcript as string, lang: r.language_code as string | null, rupees: 0.49 / 2 }
}

/** Document AI: start reading one page image. */
export async function startPage(image: File, language: string) {
  const f = new FormData()
  f.append('file', image, image.name || 'page.jpg')
  f.append('language', language)
  f.append('output_format', 'json')
  const r = await call('/doc-ai/v1/job/parse', { method: 'POST', body: f })
  return { jobId: r.job_id as string, rupees: 0.5 }
}

export type PageBlock = { text: string; layout_tag: string; reading_order: number; bbox_norm?: number[] }

export async function readPage(jobId: string): Promise<{ status: string; blocks?: PageBlock[] }> {
  const id = encodeURIComponent(jobId)
  const s = await call(`/doc-ai/v1/job/${id}/status`, { method: 'GET' })
  if (s.status !== 'completed' && s.status !== 'partially_completed') return { status: s.status }
  const r = await call(`/doc-ai/v1/job/${id}/results`, { method: 'GET' })
  const blocks: PageBlock[] = (r.documents ?? []).flatMap((d: any) => (d.pages ?? []).flatMap((p: any) => p.blocks ?? []))
  return { status: 'completed', blocks: blocks.sort((a, b) => a.reading_order - b.reading_order) }
}

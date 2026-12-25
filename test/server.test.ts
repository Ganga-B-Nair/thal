import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { app } from '../server/app'
import { resetForTests, spending } from '../server/budget'

let calls: { url: string; body: any; headers: Headers }[]
let dir: string

const answers: Record<string, (body: any) => unknown> = {
  '/v2/chat/completions': () => ({
    choices: [{ message: { content: JSON.stringify({ meaning: 'm', in_this_sentence: 's', work_example: 'w', everyday_example: 'e' }) } }],
    usage: { prompt_tokens: 1000, completion_tokens: 200 },
  }),
  '/v2/systemone': () => ({
    answers: { closeness: { type: 'score', score: 2.1, probabilities: { '0': 0.02, '1': 0.1, '2': 0.7, '3': 0.18 } } },
    usage: { input_tokens: 500 },
  }),
  '/translate': () => ({ translated_text: 'അർത്ഥം' }),
  '/text-to-speech': () => ({ audios: ['QUJD'] }),
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'thal-'))
  process.env.THAL_DATA_DIR = dir
  process.env.SARVAM_API_KEY = 'test-value'
  process.env.THAL_DAILY_RUPEES = '60'
  resetForTests()
  calls = []
  vi.stubGlobal('fetch', async (url: string, init: any) => {
    const path = new URL(url).pathname
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : init.body
    calls.push({ url: path, body, headers: new Headers(init.headers) })
    return Response.json(answers[path]!(body))
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
  rmSync(dir, { recursive: true, force: true })
})

const post = (path: string, body: unknown) =>
  app.request(`/api${path}`, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } })

const word = { word: 'austere', sentence: 'The room was austere.', guess: 'plain and strict', lang: 'ml-IN' }

test('checking a word uses 105B, Prism and Mayura, and returns the most likely level', async () => {
  const r = await post('/word/check', word)
  expect(r.status).toBe(200)
  expect(await r.json()).toMatchObject({ meaning: 'm', level: 2, ownLanguage: 'അർത്ഥം' })
  expect(calls.map((c) => c.url).sort()).toEqual(['/translate', '/v2/chat/completions', '/v2/systemone'])
  expect(calls.every((c) => c.headers.get('api-subscription-key') === 'test-value')).toBe(true)
})

test('the same question is never paid for twice', async () => {
  await post('/word/check', word)
  const paid = spending().total
  await post('/word/check', word)
  expect(calls).toHaveLength(3)
  expect(spending().total).toBe(paid)
})

test('English readers do not pay for a translation', async () => {
  await post('/word/check', { ...word, lang: 'en-IN' })
  expect(calls.some((c) => c.url === '/translate')).toBe(false)
})

test('spending is recorded and stops at the daily limit', async () => {
  process.env.THAL_DAILY_RUPEES = '1'
  expect((await post('/speak', { text: 'a'.repeat(600), lang: 'en-IN' })).status).toBe(200)
  expect(spending().today).toBeCloseTo(1.2)
  const blocked = await post('/speak', { text: 'another line', lang: 'en-IN' })
  expect(blocked.status).toBe(402)
  expect(calls).toHaveLength(1)
})

test('a missing key gives a clear answer and makes no call', async () => {
  process.env.SARVAM_API_KEY = ''
  const r = await post('/word/check', word)
  expect(r.status).toBe(503)
  expect(await r.json()).toEqual({ error: 'no_key' })
  expect(calls).toHaveLength(0)
})

test('empty and oversized input is refused before any paid call', async () => {
  expect((await post('/word/check', { ...word, guess: ' ' })).status).toBe(400)
  expect((await post('/speak', { text: 'a'.repeat(2001) })).status).toBe(400)
  expect(calls).toHaveLength(0)
})

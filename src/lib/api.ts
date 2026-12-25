import type { Lang } from '../../server/languages'
import type { Block } from './text'

// On the web the server is on the same address. The Android app needs the full address.
const BASE = import.meta.env.VITE_API_BASE ?? ''

const MESSAGES: Record<string, string> = {
  no_key: 'Sarvam is not connected yet. Add SARVAM_API_KEY to .env.local, then restart Thal.',
  budget: 'Thal has reached its Sarvam spending limit for now. Your reading and words are safe.',
  slow_down: 'That was a lot of requests at once. Wait a few minutes, then try again.',
  sarvam: 'Sarvam could not answer that. Try again in a moment.',
  bad_input: 'That was empty or too long. Try a shorter piece.',
  offline: 'Thal cannot reach its server. Check your connection, then try again.',
}

export class ApiError extends Error {
  constructor(public code: string) {
    super(MESSAGES[code] ?? 'Something went wrong on the server. Try again.')
  }
}
export const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Try again.')

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${BASE}/api${path}`, init)
  } catch {
    throw new ApiError('offline')
  }
  const type = res.headers.get('content-type') ?? ''
  if (!type.includes('json')) throw new ApiError(res.ok ? 'offline' : 'server')
  const data = await res.json()
  if (!res.ok) throw new ApiError(data.error)
  return data as T
}
const post = <T>(path: string, body: unknown) =>
  request<T>(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
const form = <T>(path: string, fields: Record<string, string | File>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(fields)) f.append(k, v)
  return request<T>(path, { method: 'POST', body: f })
}

export type Checked = {
  meaning: string
  in_this_sentence: string
  work_example: string
  everyday_example: string
  level: number
  ownLanguage: string | null
}
export type Question = { question: string; answer: string; page: number }

export const api = {
  checkWord: (b: { word: string; sentence: string; guess: string; lang: Lang }) => post<Checked>('/word/check', b),
  useWord: (b: { word: string; meaning: string; sentence: string }) => post<{ correct: boolean; natural: boolean }>('/word/use', b),
  ask: (b: { passage: string; question: string; lang: Lang }) => post<{ answer: string }>('/ask', b),
  recap: (b: { pages: string; lang: Lang }) => post<{ recap: string }>('/recap', b),
  checkpoint: (b: { pages: string; lang: Lang }) => post<{ questions: Question[] }>('/checkpoint', b),
  grade: (b: { question: string; expected: string; reply: string }) => post<{ level: number }>('/checkpoint/grade', b),
  chapter: (b: object) => post<{ title: string; story: string; story_so_far: string }>('/chapter', b),
  listen: (clip: File, terms: string[] = []) => form<{ text: string; lang: string | null }>('/listen', { clip, terms: terms.join('|') }),
  speak: (b: { text: string; lang: Lang; voice?: 'read' | 'story' }) => post<{ audio: string; type: string }>('/speak', b),
}

/** Send one photographed page to Document AI and wait for its text. */
export async function readPhoto(image: File, lang: Lang, signal?: AbortSignal): Promise<Block[]> {
  const { jobId } = await form<{ jobId: string }>('/page', { image, lang })
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, i === 0 ? 3000 : 4000))
    if (signal?.aborted) throw new DOMException('Stopped', 'AbortError')
    const r = await request<{ status: string; blocks?: Block[] }>(`/page/${jobId}`)
    if (r.status === 'completed') return r.blocks ?? []
    if (r.status === 'failed' || r.status === 'rejected') throw new Error('Document AI could not read that photo. Try again with the whole page in view and more light.')
  }
  throw new Error('Reading that page is taking too long. Try again, or type the page number.')
}

/** Phone photos are large. 1600 px is enough to read print and keeps the upload small. */
export async function shrinkPhoto(file: Blob, max = 1600): Promise<File> {
  const bmp = await createImageBitmap(file)
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * s)
  c.height = Math.round(bmp.height * s)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  bmp.close()
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.85))
  if (!blob) throw new Error('That photo could not be opened. Try another one.')
  return new File([blob], 'page.jpg', { type: 'image/jpeg' })
}

let playing: { audio: HTMLAudioElement; end: () => void } | null = null
export function stopSpeaking() {
  playing?.audio.pause()
  playing?.end()
  playing = null
}
/** Speak text with Bulbul. Resolves when the audio ends or is stopped. */
export async function say(text: string, lang: Lang, voice: 'read' | 'story' = 'read') {
  stopSpeaking()
  const { audio, type } = await api.speak({ text, lang, voice })
  await new Promise<void>((end, fail) => {
    const el = new Audio(`data:${type};base64,${audio}`)
    playing = { audio: el, end }
    el.onended = () => end()
    el.onerror = () => fail(new Error('That recording could not be played.'))
    el.play().catch(fail)
  })
}

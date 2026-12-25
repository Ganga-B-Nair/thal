// The on-device model. Books marked Private use only this, so their text never leaves the browser.
import type { MLCEngine } from '@mlc-ai/web-llm'
import type { Checked } from './api'

export const MODEL = 'gemma3-1b-it-q4f16_1-MLC'
let engine: MLCEngine | null = null
let loading: Promise<MLCEngine> | null = null

export async function deviceSupport(): Promise<string | null> {
  const gpu = (navigator as { gpu?: { requestAdapter(): Promise<{ features: Set<string> } | null> } }).gpu
  if (!gpu) return 'This browser cannot run the on-device model. Chrome or Edge on a computer can.'
  const adapter = await gpu.requestAdapter().catch(() => null)
  if (!adapter) return 'This device’s graphics chip cannot run the on-device model.'
  if (!adapter.features.has('shader-f16')) return 'This device’s graphics chip is missing a feature the on-device model needs.'
  return null
}
export const deviceReady = () => engine !== null

export async function loadDevice(onProgress: (fraction: number) => void) {
  if (engine) return engine
  loading ??= (async () => {
    const { CreateMLCEngine } = await import('@mlc-ai/web-llm')
    return CreateMLCEngine(MODEL, { initProgressCallback: (p) => onProgress(p.progress) })
  })()
  try {
    engine = await loading
    return engine
  } finally {
    loading = null
  }
}

async function complete(prompt: string, maxTokens: number) {
  if (!engine) throw new Error('Load the on-device model first. You will find it under You.')
  const r = await engine.chat.completions.create({ messages: [{ role: 'user', content: prompt }], temperature: 0.2, max_tokens: maxTokens })
  return (r.choices[0]?.message.content ?? '').trim()
}

/** A 1B model is unreliable at scoring and JSON, so it only explains. The reader compares their own guess. */
export async function meaningOnDevice(word: string, sentence: string): Promise<Omit<Checked, 'level'>> {
  const meaning = await complete(
    `Sentence: "${sentence}"\n\nIn at most 20 words, what does "${word}" mean in this sentence? Reply with the meaning only.`,
    60,
  )
  return { meaning, in_this_sentence: '', work_example: '', everyday_example: '', ownLanguage: null }
}
export const recapOnDevice = (pages: string) =>
  complete(`These are pages I have already read:\n\n${pages.slice(0, 6000)}\n\nRemind me what happened in three short sentences. Use only these pages.`, 160)

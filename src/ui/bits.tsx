import { useEffect, useRef, useState, type ReactNode } from 'react'
import { api, errorText, say, stopSpeaking } from '../lib/api'
import type { Shelf } from '../lib/db'
import type { Lang } from '../../server/languages'

const PATHS = {
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  close: 'M6 6l12 12M18 6L6 18',
  mic: 'M12 4a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V7a3 3 0 0 1 3-3zM6 11v1a6 6 0 0 0 12 0v-1M12 18v3',
  sound: 'M5 10v4h3l5 4V6L8 10zM16.5 9a4.5 4.5 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11',
  stop: 'M7 7h10v10H7z',
  camera: 'M4 8h4l2-3h4l2 3h4v11H4zM12 10.2a3.3 3.3 0 1 0 0 6.6 3.3 3.3 0 0 0 0-6.6z',
  plus: 'M12 5v14M5 12h14',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v9H5z',
  today: 'M4 6c3-1.6 6-1.4 8 0 2-1.4 5-1.6 8 0v13c-3-1.6-6-1.4-8 0-2-1.4-5-1.6-8 0zM12 6v13',
  shelf: 'M4 7h16M6 12h14M4 17h16',
  words: 'M5 18L10 6l5 12M7 14h6M17 12v6M17 9v.01',
  year: 'M6 20c8-2-2-7 5-9s6-5 2-7M6 20h.01M13 4h.01',
  you: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 20c1-4 4-6 7-6s6 2 7 6',
}
export type IconName = keyof typeof PATHS
export const Icon = ({ name }: { name: IconName }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[name]} /></svg>
)

/** The side of a book, flat: the stained part is what has been read. */
export function Edge({ fraction, shelf, height = 18, marks = true }: { fraction: number; shelf: Shelf; height?: number; marks?: boolean }) {
  return (
    <div className="edge" data-shelf={shelf} style={{ height }} aria-hidden="true">
      <div className="edge-read" style={{ width: `${Math.min(100, fraction * 100)}%` }} />
      {marks && [0.25, 0.5, 0.75].map((q) => <i key={q} data-done={fraction >= q} style={{ left: `${q * 100}%` }} />)}
    </div>
  )
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog ref={ref} className="sheet" aria-label={title} onCancel={(e) => (e.preventDefault(), onClose())} onClick={(e) => e.target === ref.current && onClose()}>
      <div className="sheet-in">
        <header><h2>{title}</h2><button className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="close" /></button></header>
        {children}
      </div>
    </dialog>
  )
}

/** Listen to a piece of text. Shows Stop while it plays. */
export function Speak({ text, lang, voice, label = 'Listen' }: { text: string; lang: Lang; voice?: 'read' | 'story'; label?: string }) {
  const [state, setState] = useState<'idle' | 'busy'>('idle')
  const [error, setError] = useState('')
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      stopSpeaking()
    }
  }, [])
  const go = async () => {
    if (state === 'busy') return stopSpeaking()
    setError('')
    setState('busy')
    try {
      await say(text, lang, voice)
    } catch (e) {
      if (alive.current) setError(errorText(e))
    }
    if (alive.current) setState('idle')
  }
  return (
    <>
      <button type="button" className="quiet" onClick={go}><Icon name={state === 'busy' ? 'stop' : 'sound'} />{state === 'busy' ? 'Stop' : label}</button>
      {error && <p className="error" role="alert">{error}</p>}
    </>
  )
}

/** Hold a voice answer of up to 28 seconds. Saaras turns it into text in the language spoken. */
export function VoiceInput({ onText, terms, disabled }: { onText: (t: string) => void; terms?: string[]; disabled?: boolean }) {
  const [state, setState] = useState<'idle' | 'recording' | 'reading'>('idle')
  const [error, setError] = useState('')
  const rec = useRef<MediaRecorder | null>(null)
  const timer = useRef(0)
  useEffect(() => () => {
    clearTimeout(timer.current)
    if (rec.current) {
      rec.current.onstop = null
      if (rec.current.state !== 'inactive') rec.current.stop()
      rec.current.stream.getTracks().forEach((t) => t.stop())
    }
  }, [])
  const start = async () => {
    setError('')
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      return setError('Thal needs the microphone for this. Allow it in your browser or phone settings, or type instead.')
    }
    const r = new MediaRecorder(stream)
    const chunks: Blob[] = []
    r.ondataavailable = (e) => chunks.push(e.data)
    r.onstop = async () => {
      clearTimeout(timer.current)
      stream.getTracks().forEach((t) => t.stop())
      setState('reading')
      try {
        const type = (r.mimeType || 'audio/webm').split(';')[0]!
        const clip = new File(chunks, `clip.${type.includes('mp4') ? 'mp4' : 'webm'}`, { type })
        const { text } = await api.listen(clip, terms)
        if (text.trim()) onText(text.trim())
        else setError('Nothing was heard. Try again a little closer to the microphone.')
      } catch (e) {
        setError(errorText(e))
      }
      setState('idle')
    }
    rec.current = r
    r.start()
    setState('recording')
    timer.current = window.setTimeout(() => r.state === 'recording' && r.stop(), 28_000)
  }
  return (
    <div className="voice">
      <button type="button" className="quiet" data-on={state === 'recording'} disabled={disabled || state === 'reading'} onClick={() => (state === 'recording' ? rec.current?.stop() : start())}>
        <Icon name={state === 'recording' ? 'stop' : 'mic'} />
        {state === 'idle' ? 'Say it' : state === 'recording' ? 'Done speaking' : 'Writing it down'}
      </button>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  )
}

export function Choice<T extends string | number>({ name, value, options, onChange }: { name: string; value: T | undefined; options: { value: T; label: string; hint?: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="choices" role="radiogroup" aria-label={name}>
      {options.map((o) => (
        <label key={o.value} data-on={o.value === value}>
          <input type="radio" name={name} checked={o.value === value} onChange={() => onChange(o.value)} />
          <span>{o.label}</span>
          {o.hint && <small>{o.hint}</small>}
        </label>
      ))}
    </div>
  )
}

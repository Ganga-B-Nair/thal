import { useEffect, useState } from 'react'
import { LANGUAGES, type Lang } from '../../server/languages'
import { errorText } from '../lib/api'
import { db, type Book, type Profile } from '../lib/db'
import { deviceReady, deviceSupport, loadDevice } from '../lib/device'
import { isAndroid, Nudge, WATCHED, type NudgeStatus } from '../lib/nudge'
import { monthlyPages } from '../lib/plan'
import { pageText, openPdf } from '../lib/pdf'
import { DAYS, GENRES, MINUTES } from '../quiz'
import { sentenceAt } from '../lib/text'
import { LookEditor } from '../ui/LookEditor'

function DeviceModel() {
  const [blocked, setBlocked] = useState<string | null>()
  const [part, setPart] = useState<number>()
  const [ready, setReady] = useState(deviceReady())
  const [error, setError] = useState('')
  useEffect(() => void deviceSupport().then(setBlocked), [])
  const load = async () => {
    setError('')
    setPart(0)
    try {
      await loadDevice(setPart)
      setReady(true)
    } catch (e) {
      setError(`The on-device model did not load. ${errorText(e)}`)
    }
    setPart(undefined)
  }
  return (
    <section className="card">
      <h2>Private books</h2>
      <p>Books marked Private use a small model that runs inside this browser. Their text is never sent anywhere.</p>
      {blocked ? <p className="notice">{blocked}</p> : ready ? <p className="notice">The on-device model is ready until you close Thal.</p>
        : part !== undefined ? <><progress value={part} max={1} aria-label="Loading the on-device model" /><p className="soft">{Math.round(part * 100)}%. You can keep reading.</p></>
        : <><button className="quiet" disabled={blocked === undefined} onClick={load}>Load the on-device model</button><p className="soft">The first time downloads several hundred megabytes, so use Wi-Fi.</p></>}
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  )
}

function ScrollNudge({ book }: { book?: Book }) {
  const [status, setStatus] = useState<NudgeStatus>()
  const [apps, setApps] = useState<string[]>(() => JSON.parse(localStorage.getItem('thal-nudge') ?? '["com.instagram.android"]'))
  const [error, setError] = useState('')
  const refresh = () => void Nudge.status().then(setStatus, (e) => setError(errorText(e)))
  useEffect(() => {
    if (!isAndroid) return
    refresh()
    const seen = () => document.visibilityState === 'visible' && refresh()
    document.addEventListener('visibilitychange', seen)
    return () => document.removeEventListener('visibilitychange', seen)
  }, [])
  if (!isAndroid) return (
    <section className="card"><h2>Scroll nudge</h2><p>A website cannot see or cover other apps, so this works in the Thal app for Android. It slides your book over Instagram and offers two pages instead.</p></section>
  )
  const start = async () => {
    setError('')
    try {
      let line = ''
      // The next line of the book is shown over other apps, so a private book never offers one.
      if (book && !book.private) {
        const page = Math.min(book.read + 1, book.pages)
        const t = await pageText(book.id, page, book.kind === 'pdf' ? await openPdf(book.id) : undefined)
        line = sentenceAt(t, 0, 160)
      }
      await Nudge.start({ packages: apps, title: book?.title ?? 'Your book', line, read: book ? book.read / book.pages : 0, color: book?.shelf === 'work' ? '#2f4aa8' : '#d42e57' })
      localStorage.setItem('thal-nudge', JSON.stringify(apps))
      refresh()
    } catch (e) {
      setError(errorText(e))
    }
  }
  return (
    <section className="card">
      <h2>Scroll nudge</h2>
      <p>When you open one of these apps, your book slides over it. You can always carry on.</p>
      <div className="choices">{WATCHED.map((a) => <label key={a.id} data-on={apps.includes(a.id)}><input type="checkbox" checked={apps.includes(a.id)} onChange={(e) => setApps(e.target.checked ? [...apps, a.id] : apps.filter((x) => x !== a.id))} /><span>{a.name}</span></label>)}</div>
      {status && !status.usage && <p>Thal needs to see which app is open. It does not see what you do in it. <button className="link" onClick={() => void Nudge.askUsage()}>Allow usage access</button></p>}
      {status && !status.overlay && <p>Thal needs to show a card over other apps. <button className="link" onClick={() => void Nudge.askOverlay()}>Allow display over apps</button></p>}
      <div className="row">
        <button className="primary" disabled={!status?.usage || !status.overlay || !apps.length} onClick={start}>{status?.running ? 'Update the nudge' : 'Turn on'}</button>
        {status?.running && <button className="quiet" onClick={() => void Nudge.stop().then(refresh)}>Turn off</button>}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  )
}

export function You({ profile, book }: { profile: Profile; book?: Book }) {
  const set = (p: Partial<Profile>) => {
    const next = { ...profile, ...p }
    if ('minutes' in p || 'days' in p) {
      const monthly = monthlyPages(next.minutes, next.days)
      next.nextChapterAt = Math.max(0, next.nextChapterAt - next.monthly + monthly)
      next.monthly = monthly
    }
    void db.profile.put(next)
  }
  return (
    <main className="page">
      <header className="page-head"><h1>You</h1></header>
      <div className="you-grid">
        <section className="card"><h2>{profile.name}</h2><LookEditor look={profile.look} onChange={(look) => set({ look })} /></section>
        <div>
          <section className="card">
            <h2>Reading</h2>
            <div className="two">
              <label className="field"><span>Time</span><select value={profile.minutes} onChange={(e) => set({ minutes: +e.target.value })}>{MINUTES.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</select></label>
              <label className="field"><span>Days a week</span><select value={profile.days} onChange={(e) => set({ days: +e.target.value })}>{DAYS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</select></label>
              <label className="field"><span>Your language</span><select value={profile.lang} onChange={(e) => set({ lang: e.target.value as Lang })}>{Object.entries(LANGUAGES).map(([v, l]) => <option key={v} value={v}>{l.own}</option>)}</select></label>
              <label className="field"><span>Story</span><select value={profile.genre} onChange={(e) => set({ genre: e.target.value })}>{GENRES.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}</select></label>
            </div>
            <label className="field"><span>Reading for yourself: {profile.mineTarget}%</span><input type="range" min={10} max={90} step={10} value={profile.mineTarget} onChange={(e) => set({ mineTarget: +e.target.value })} /></label>
          </section>
          <ScrollNudge book={book} />
          <DeviceModel />
          <section className="card"><h2>Where things are kept</h2><p>Your books, words and story are saved on this device only. When you ask for help with a book that is not private, the passage, photo or voice clip goes to Sarvam to be answered. Sarvam keeps page photos for 8 days.</p></section>
        </div>
      </div>
    </main>
  )
}

import { useState } from 'react'
import { api, errorText } from '../lib/api'
import { db, type Book, type Chapter, type Profile, type Progress, type Word } from '../lib/db'
import { measuredPace, monthlyPages, nextChapter, sizeLabel, split, thicknessOf } from '../lib/plan'
import { listenPieces } from '../lib/text'
import { genreOf } from '../quiz'
import { Sheet, Speak } from '../ui/bits'
import { Character, COMPANIONS } from '../ui/Character'

// Twelve stops on a winding road, three to a row, read like a river from the bottom up.
const STOPS = Array.from({ length: 12 }, (_, i) => {
  const row = Math.floor(i / 3)
  const col = row % 2 ? 2 - (i % 3) : i % 3
  return { x: 64 + col * 116 + (row % 2 ? -8 : 8), y: 500 - row * 128 - (i % 3) * 14 }
})
const ROAD = STOPS.map((p, i) => {
  if (!i) return `M${p.x} ${p.y}`
  const a = STOPS[i - 1]!
  return i % 3 === 0 ? `C${a.x + (a.x > 180 ? 66 : -66)} ${a.y - 24} ${p.x + (p.x > 180 ? 66 : -66)} ${p.y + 30} ${p.x} ${p.y}` : `Q${(a.x + p.x) / 2} ${(a.y + p.y) / 2 + 24} ${p.x} ${p.y}`
}).join('')

function Story({ text, words }: { text: string; words: string[] }) {
  const stems = words.map((w) => w.toLowerCase()).filter(Boolean)
  // Marks a learned word in any form that begins with it, such as "linger" in "lingered".
  const mine = (t: string) => stems.some((s) => t.toLowerCase().startsWith(s.length > 5 ? s.slice(0, -1) : s) && t.length <= s.length + 4)
  return <>{text.split(/\n{2,}/).map((p, i) => <p key={i}>{p.split(/([\p{L}\p{M}'’-]+)/u).map((t, j) => (j % 2 && mine(t) ? <mark key={j}>{t}</mark> : t))}</p>)}</>
}

export function Year({ profile, books, words, progress, chapters }: { profile: Profile; books: Book[]; words: Word[]; progress: Progress[]; chapters: Chapter[] }) {
  const [reading, setReading] = useState<number>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const genre = genreOf(profile.genre)
  const s = split(progress)
  const next = nextChapter({ written: chapters.length, words: words.length, totalPages: s.total, nextAt: profile.nextChapterAt })
  const mm = (pages: number) => thicknessOf({ pages: Math.max(pages, 0) })
  const total = sizeLabel(mm(s.total))
  const full = Math.max(profile.monthly * 12, s.total, 1)
  const here = STOPS[Math.min(Math.max(chapters.length - 1, 0), 11)]!
  const pace = measuredPace(progress)
  const honest = pace ? monthlyPages(profile.minutes, profile.days, pace) : null

  const write = async () => {
    setBusy(true)
    setError('')
    try {
      const used = new Set(chapters.flatMap((c) => c.words))
      const isPrivate = (w: Word) => w.onDevice || books.find((b) => b.id === w.bookId)?.private
      const fresh = words.filter((w) => !used.has(w.word) && !isPrivate(w)).slice(0, 10)
      const last = chapters.at(-1)
      const since = split(progress.filter((p) => p.at > (last?.at ?? 0)))
      const c = await api.chapter({
        genre: `${genre.label}, at ${next!.number === 0 ? 'the edge of the map' : genre.places[next!.number - 1]}`,
        hero: profile.name, companion: profile.look.companion ? COMPANIONS[profile.look.companion] : '', chapter: next!.number,
        words: fresh.map((w) => ({ word: w.word, meaning: w.meaning })), pagesForWork: since.work, pagesForSelf: since.mine, storySoFar: last?.soFar ?? '',
      })
      await db.transaction('rw', db.chapters, db.profile, async () => {
        await db.chapters.put({ number: next!.number, title: c.title, story: c.story, soFar: c.story_so_far, words: fresh.map((w) => w.word), at: Date.now() })
        await db.profile.update(1, { nextChapterAt: s.total + profile.monthly })
      })
      setReading(next!.number)
    } catch (e) {
      setError(errorText(e))
    }
    setBusy(false)
  }
  const chapter = chapters.find((c) => c.number === reading)

  return (
    <main className="page year">
      <header className="page-head"><h1>{profile.name}’s year</h1></header>
      <div className="year-grid">
        <section className="map">
          <svg viewBox="0 0 360 560" role="img" aria-label={`Map of twelve places. ${chapters.length ? `You are at ${genre.places[Math.max(chapters.length - 2, 0)]}.` : 'Your journey has not begun.'}`}>
            <path d={ROAD} className="road" />
            {STOPS.map((p, i) => {
              const done = chapters.some((c) => c.number === i + 1)
              return (
                <g key={i} className="stop" data-done={done} data-next={next?.number === i + 1}>
                  <circle cx={p.x} cy={p.y} r="17" /><text x={p.x} y={p.y + 5} className="num">{i + 1}</text>
                  <text x={p.x} y={p.y + 35} className="place">{genre.places[i]}</text>
                </g>
              )
            })}
            <g transform={`translate(${here.x - 32} ${here.y - 84})`} className="walker"><Character look={profile.look} size={64} /></g>
          </svg>
        </section>
        <div className="year-side">
          {next && (
            <section className="card">
              <h2>{next.number === 0 ? 'Prologue' : `Chapter ${next.number}: ${genre.places[next.number - 1]}`}</h2>
              <p>{next.ready ? 'Enough has been read. Sarvam will write this chapter with the words you kept.'
                : next.unit === 'words' ? `Keep ${next.left} more ${next.left === 1 ? 'word' : 'words'} to begin the story.` : `${next.left} more ${next.left === 1 ? 'page' : 'pages'}, from either shelf, opens it.`}</p>
              {next.ready && <button className="primary" disabled={busy} onClick={write}>{busy ? 'Writing your chapter' : 'Write my chapter'}</button>}
              {error && <p className="error" role="alert">{error}</p>}
            </section>
          )}
          <section className="card">
            <h2>Your stack</h2>
            <p className="measure"><b>{total.value}</b> {total.unit}</p>
            <div className="stack" aria-hidden="true"><i data-shelf="work" style={{ width: `${(Math.max(s.work, 0) / full) * 100}%` }} /><i data-shelf="mine" style={{ width: `${(Math.max(s.mine, 0) / full) * 100}%` }} /></div>
            <ul className="legend"><li data-shelf="mine">For you: {s.mine} pages</li><li data-shelf="work">For work: {s.work} pages</li></ul>
            <p className="soft">{s.minePercent === null ? `You wanted ${profile.mineTarget}% of it to be for you.` : `${s.minePercent}% is for you. You wanted ${profile.mineTarget}%.`} A full year at your plan is {sizeLabel(mm(profile.monthly * 12)).value} {sizeLabel(mm(profile.monthly * 12)).unit}.</p>
          </section>
          <section className="card">
            <h2>Your plan</h2>
            <p>{profile.minutes} minutes, {profile.days === 7 ? 'every day' : `${profile.days} days a week`}: about <b>{profile.monthly}</b> pages a month.</p>
            {honest && Math.abs(honest - profile.monthly) / profile.monthly > 0.1 && (
              <><p>Your real pace is {pace!.toFixed(1)} pages a minute, so {honest} pages fits you better.</p>
                <button className="quiet" onClick={() => void db.profile.update(1, { monthly: honest, nextChapterAt: Math.max(s.total, profile.nextChapterAt - profile.monthly + honest) })}>Use {honest} pages</button></>
            )}
          </section>
          {chapters.length > 0 && (
            <section className="card"><h2>Written so far</h2>
              <ol className="chapters">{chapters.map((c) => <li key={c.number}><button className="link" onClick={() => setReading(c.number)}>{c.number === 0 ? 'Prologue' : c.number}. {c.title}</button></li>)}</ol></section>
          )}
        </div>
      </div>
      {chapter && (
        <Sheet title={chapter.title} onClose={() => setReading(undefined)}>
          <div className="story"><Story text={chapter.story} words={chapter.words} /></div>
          {chapter.words.length > 0 && <p className="soft">Highlighted words are ones you kept.</p>}
          <div className="row">{listenPieces(chapter.story.replace(/\s+/g, ' '), 1900).map((p, i, all) => <Speak key={i} text={p} lang="en-IN" voice="story" label={all.length > 1 ? `Hear part ${i + 1}` : 'Hear it told'} />)}</div>
        </Sheet>
      )}
    </main>
  )
}

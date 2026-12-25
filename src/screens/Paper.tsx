import { useLiveQuery } from 'dexie-react-hooks'
import { lazy, Suspense, useState } from 'react'
import { errorText, readPhoto, shrinkPhoto } from '../lib/api'
import { db, setRead, type Book, type Profile } from '../lib/db'
import { sizeLabel, thicknessOf } from '../lib/plan'
import { blocksToText, pageNumberIn } from '../lib/text'
import { Icon } from '../ui/bits'
import { Checkpoint } from '../ui/Checkpoint'
import { WordSheet } from '../ui/WordSheet'
import { Ask, Words } from './Reader'
const Book3D = lazy(() => import('../ui/Book3D'))

/** A paper book: Thal keeps its thickness, and a photo of a page brings its words in. */
export function Paper({ book, profile, onLeave }: { book: Book; profile: Profile; onLeave: () => void }) {
  const [page, setPage] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [unplaced, setUnplaced] = useState('')
  const [quarter, setQuarter] = useState<number>()
  const [pick, setPick] = useState<{ word: string; sentence: string }>()
  const [ask, setAsk] = useState(false)
  const latest = useLiveQuery(() => db.pages.where('bookId').equals(book.id).last(), [book.id])
  const size = sizeLabel(thicknessOf(book, book.read))
  const whole = sizeLabel(thicknessOf(book))

  const update = async (to: number) => {
    const crossed = await setRead(book.id, to)
    if (crossed.length) setQuarter(crossed.at(-1))
    if (unplaced) {
      await db.pages.put({ bookId: book.id, page: to, text: unplaced })
      setUnplaced('')
    }
    setPage('')
    setNote(`Saved. You are on page ${to}.`)
  }
  const photo = async (file?: File) => {
    if (!file) return
    setBusy(true)
    setError('')
    setNote('')
    try {
      const blocks = await readPhoto(await shrinkPhoto(file), book.lang)
      const n = pageNumberIn(blocks, book.pages)
      const text = blocksToText(blocks)
      if (n) {
        if (text) await db.pages.put({ bookId: book.id, page: n, text })
        if (n > book.read) await update(n)
        else setNote(`That is page ${n}, which you have already read. Its words are below.`)
      } else {
        setUnplaced(text)
        setNote('The page was read, but its number was not clear. Type the number to save it.')
      }
    } catch (e) {
      setError(errorText(e))
    }
    setBusy(false)
  }
  const n = Number(page)
  const valid = Number.isInteger(n) && n >= 1 && n <= book.pages
  return (
    <main className="page paper">
      <button className="quiet" onClick={onLeave}><Icon name="back" />Today</button>
      <div className="paper-grid">
        <section className="field-panel" data-shelf={book.shelf}>
          <Suspense fallback={<div className="book3d" />}>
            <Book3D title={book.title} author={book.author} mm={thicknessOf(book)} fraction={book.read / book.pages} cover={book.cover} stain={book.shelf === 'work' ? '#2f4aa8' : '#d42e57'} pose="edge" />
          </Suspense>
          <p className="measure"><b>{size.value}</b> {size.unit} <small>of {whole.value} {whole.unit}</small></p>
        </section>
        <section>
          <h1>{book.title}</h1>
          <p className="soft">{book.author && `${book.author} · `}Page {book.read} of {book.pages}</p>
          <form className="row end" onSubmit={(e) => (e.preventDefault(), valid && void update(n))}>
            <label className="field"><span>I stopped on page</span><input inputMode="numeric" value={page} onChange={(e) => setPage(e.target.value.replace(/\D/g, ''))} placeholder={String(Math.min(book.read + 1, book.pages))} /></label>
            <button className="primary" disabled={!valid}>Save</button>
          </form>
          {valid && n < book.read && <p className="soft">This moves you back from page {book.read}, to correct a mistake.</p>}
          {!book.private && (
            <label className="photo" data-busy={busy}><Icon name="camera" /><span>{busy ? 'Reading your page. This takes a few seconds.' : 'Photograph the page you stopped on'}</span>
              <input type="file" accept="image/*" capture="environment" disabled={busy} onChange={(e) => { void photo(e.target.files?.[0]); e.target.value = '' }} />
            </label>
          )}
          {note && <p className="notice" role="status">{note}</p>}
          {error && <p className="error" role="alert">{error}</p>}
          <div className="row">
            <button className="quiet" onClick={() => setPick({ word: '', sentence: '' })}><Icon name="plus" />Word</button>
            {latest && !book.private && <button className="quiet" onClick={() => setAsk(true)}>Ask about page {latest.page}</button>}
          </div>
          {latest && <><h2>Page {latest.page}</h2><Words text={latest.text} onPick={setPick} /></>}
        </section>
      </div>
      {pick && <WordSheet {...pick} page={latest?.page ?? book.read} book={book} profile={profile} onClose={() => setPick(undefined)} />}
      {ask && latest && <Ask book={book} profile={profile} passage={latest.text} onClose={() => setAsk(false)} />}
      {quarter && <Checkpoint book={book} quarter={quarter} profile={profile} onClose={() => setQuarter(undefined)} />}
    </main>
  )
}

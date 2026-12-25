import { lazy, Suspense, useState } from 'react'
import type { Book, Chapter, Profile, Progress, Word } from '../lib/db'
import { isAndroid } from '../lib/nudge'
import { DAY, nextChapter, sizeLabel, split, thicknessOf } from '../lib/plan'
import { Icon } from '../ui/bits'
import type { Pose } from '../ui/Book3D'
import { Marked } from '../ui/WordSheet'
const Book3D = lazy(() => import('../ui/Book3D'))

const POSES: { value: Pose; label: string }[] = [{ value: 'closed', label: 'Cover' }, { value: 'edge', label: 'Edge' }, { value: 'open', label: 'Open' }]

type Props = { profile: Profile; books: Book[]; words: Word[]; progress: Progress[]; chapters: Chapter[]; onOpen: (id: number) => void; onAdd: () => void; go: (to: string) => void }

export function Today({ profile, books, words, progress, chapters, onOpen, onAdd, go }: Props) {
  const [pose, setPose] = useState<Pose>('closed')
  const unfinished = books.filter((b) => !b.finishedAt)
  const book = unfinished[0] ?? books[0]
  const midnight = new Date().setHours(0, 0, 0, 0)
  const today = Math.max(0, split(progress.filter((p) => p.at >= midnight)).total)
  const goal = Math.max(1, Math.round((profile.monthly * 12) / (profile.days * 52)))
  const word = [...words].filter((w) => w.due <= Date.now() + DAY).sort((a, b) => a.due - b.due)[0]
  const s = split(progress)
  const chapter = nextChapter({ written: chapters.length, words: words.length, totalPages: s.total, nextAt: profile.nextChapterAt })
  const month = split(progress.filter((p) => p.at > Date.now() - 30 * DAY))
  // Suggest the other shelf only after enough reading to mean something.
  const drift = month.total >= 20 && month.minePercent !== null && Math.abs(month.minePercent - profile.mineTarget) >= 15
    ? (month.minePercent < profile.mineTarget ? 'mine' : 'work') : null
  const other = drift && unfinished.find((b) => b.shelf === drift && b.id !== book?.id)
  const done = book ? sizeLabel(thicknessOf(book, book.read)) : null
  const whole = book ? sizeLabel(thicknessOf(book)) : null

  return (
    <main className="today">
      {book ? (
        <section className="hero" data-shelf={book.shelf}>
          <div className="hero-top">
            <p className="measure"><b>{done!.value}</b> {done!.unit} <small>of {whole!.value} {whole!.unit}</small></p>
            <div className="seg" role="group" aria-label="Turn the book">{POSES.map((p) => <button key={p.value} aria-pressed={pose === p.value} onClick={() => setPose(p.value)}>{p.label}</button>)}</div>
          </div>
          <Suspense fallback={<div className="book3d" />}>
            <Book3D title={book.title} author={book.author} mm={thicknessOf(book)} fraction={book.read / book.pages} cover={book.cover} stain={book.shelf === 'work' ? '#2f4aa8' : '#d42e57'} pose={pose} />
          </Suspense>
          <div className="hero-foot">
            <div><h1>{book.title}</h1><p>{book.finishedAt ? 'Finished' : `Page ${book.read} of ${book.pages}`}</p></div>
            <button className="primary" onClick={() => onOpen(book.id)}>{book.finishedAt ? 'Open again' : book.read ? 'Keep reading' : 'Start reading'}<Icon name="next" /></button>
          </div>
        </section>
      ) : (
        <section className="hero empty">
          <p className="hello" lang="ml">താൾ</p>
          <h1>Your first page, {profile.name}</h1>
          <p>Add a PDF or a paper book. Thal shows how thick the part you have read is growing.</p>
          <button className="primary" onClick={onAdd}><Icon name="plus" />Add a book</button>
        </section>
      )}

      <div className="cards">
        <section className="card">
          <h2>Today</h2>
          <p className="big"><b>{today}</b> of {goal} pages</p>
          <div className="leaves" aria-hidden="true">{Array.from({ length: Math.min(goal, 24) }, (_, i) => <i key={i} data-on={i < (today / goal) * Math.min(goal, 24)} />)}</div>
        </section>
        <section className="card">
          <h2>Word of the day</h2>
          {word ? <><p className="big"><b>{word.word}</b></p><p className="quote"><Marked sentence={word.sentence} word={word.word} /></p><button className="quiet" onClick={() => go(`/words/${word.id}`)}>Use it</button></>
            : <p>{words.length ? 'Nothing is due today. Your words are resting.' : 'Tap any word while you read, guess its meaning, and keep it. It will come back here.'}</p>}
        </section>
        {chapter && (
          <section className="card">
            <h2>{chapter.number === 0 ? 'Your prologue' : `Chapter ${chapter.number}`}</h2>
            <p>{chapter.ready ? 'It is ready to be written with your words.' : `${chapter.left} more ${chapter.unit === 'words' ? (chapter.left === 1 ? 'word' : 'words') : (chapter.left === 1 ? 'page' : 'pages')} to open it.`}</p>
            <button className={chapter.ready ? 'primary' : 'quiet'} onClick={() => go('/year')}>{chapter.ready ? 'Open it' : 'See the map'}</button>
          </section>
        )}
        {drift && (
          <section className="card">
            <h2>{drift === 'mine' ? 'Something for you' : 'Back to work'}</h2>
            <p>This month {month.minePercent}% of your reading was for you. You wanted {profile.mineTarget}%.</p>
            <button className="quiet" onClick={() => (other ? onOpen(other.id) : onAdd())}>{other ? other.title : 'Add a book'}</button>
          </section>
        )}
        {profile.stops === 'phone' && (
          <section className="card">
            <h2>When your thumb wanders</h2>
            <p>{isAndroid ? 'Thal can slide your book over Instagram and offer two pages instead.' : 'The Thal app for Android can slide your book over Instagram and offer two pages instead.'}</p>
            {isAndroid && <button className="quiet" onClick={() => go('/you')}>Set it up</button>}
          </section>
        )}
      </div>
    </main>
  )
}

import { useState } from 'react'
import { api, errorText, type Question } from '../lib/api'
import type { Book, Profile } from '../lib/db'
import { readPagesText } from '../lib/pdf'
import { sizeLabel, thicknessOf } from '../lib/plan'
import { Edge, Sheet, VoiceInput } from './bits'

const NAMES = ['', 'A quarter read', 'Halfway', 'Three quarters', 'Finished']
const RESULT = ['Not yet', 'Partly there', 'You remembered']

export function Checkpoint({ book, quarter, profile, onClose, onGoTo }: { book: Book; quarter: number; profile: Profile; onClose: () => void; onGoTo?: (page: number) => void }) {
  const [questions, setQuestions] = useState<Question[]>()
  const [at, setAt] = useState(0)
  const [reply, setReply] = useState('')
  const [level, setLevel] = useState<number>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const size = sizeLabel(thicknessOf(book, book.read))
  const from = Math.floor((book.pages * (quarter - 1)) / 4) + 1
  const to = Math.ceil((book.pages * quarter) / 4)

  const run = async (work: () => Promise<void>) => {
    setBusy(true)
    setError('')
    try { await work() } catch (e) { setError(errorText(e)) }
    setBusy(false)
  }
  const begin = () => run(async () => {
    const pages = await readPagesText(book.id, from, to, 12_000, true)
    if (pages.length < 300) throw new Error('Thal has no text for these pages, so it cannot ask about them. Photograph a few pages as you read and it can next time.')
    setQuestions((await api.checkpoint({ pages, lang: profile.lang })).questions)
  })
  const q = questions?.[at]
  const grade = () => run(async () => setLevel((await api.grade({ question: q!.question, expected: q!.answer, reply })).level))
  const next = () => {
    if (at + 1 >= questions!.length) return onClose()
    setAt(at + 1)
    setReply('')
    setLevel(undefined)
  }

  return (
    <Sheet title={NAMES[quarter]!} onClose={onClose}>
      <Edge fraction={book.read / book.pages} shelf={book.shelf} height={34} />
      {!q ? (
        <>
          <p>{size.value} {size.unit} of <b>{book.title}</b> {quarter === 4 ? 'is behind you. That is the whole book.' : 'is behind you.'}</p>
          {quarter === 4 && book.hope && <blockquote><small>When you started, you hoped for this</small>{book.hope}</blockquote>}
          {book.private
            ? <><p className="soft">This book is private, so Thal does not send its pages anywhere to write questions.</p><button className="primary" onClick={onClose}>Keep reading</button></>
            : <><p>Three questions, answered aloud or typed, help this part stay with you.</p>
              <div className="row"><button className="primary" disabled={busy} onClick={begin}>{busy ? 'Reading back' : 'Ask me'}</button><button className="quiet" onClick={onClose}>Not now</button></div></>}
        </>
      ) : (
        <>
          <p className="soft">{at + 1} of {questions!.length}</p>
          <h3>{q.question}</h3>
          {level === undefined ? (
            <form onSubmit={(e) => (e.preventDefault(), reply.trim() && !busy && void grade())}>
              <label className="field"><span>Your answer</span><textarea rows={3} maxLength={800} value={reply} onChange={(e) => setReply(e.target.value)} /></label>
              <div className="row"><button className="primary" disabled={!reply.trim() || busy}>{busy ? 'Checking' : 'Check'}</button><VoiceInput onText={setReply} disabled={busy} /></div>
            </form>
          ) : (
            <>
              <p className="verdict" data-level={level === 2 ? 3 : level}><strong>{RESULT[level]}</strong></p>
              <p>{q.answer}</p>
              <div className="row">
                <button className="primary" onClick={next}>{at + 1 < questions!.length ? 'Next question' : 'Done'}</button>
                {level < 2 && onGoTo && q.page >= 1 && q.page <= book.read && <button className="quiet" onClick={() => (onGoTo(q.page), onClose())}>See page {q.page}</button>}
              </div>
            </>
          )}
        </>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </Sheet>
  )
}

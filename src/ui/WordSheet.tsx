import { useState } from 'react'
import { api, errorText, type Checked } from '../lib/api'
import { db, type Book, type Profile } from '../lib/db'
import { deviceReady, meaningOnDevice } from '../lib/device'
import { nextPractice } from '../lib/plan'
import { Choice, Sheet, Speak, VoiceInput } from './bits'

export const LEVELS = ['Not this time', 'Partly right', 'Close', 'Exact']

export function Marked({ sentence, word }: { sentence: string; word: string }) {
  const at = sentence.toLowerCase().indexOf(word.toLowerCase())
  if (at < 0) return <>{sentence}</>
  return <>{sentence.slice(0, at)}<mark>{sentence.slice(at, at + word.length)}</mark>{sentence.slice(at + word.length)}</>
}

/** Meet, guess, check, keep. The meaning stays hidden until there is a guess. */
export function WordSheet({ word: w0, sentence: s0, page, book, profile, onClose }: { word: string; sentence: string; page: number; book: Book; profile: Profile; onClose: () => void }) {
  const [word, setWord] = useState(w0)
  const [sentence, setSentence] = useState(s0)
  const [guess, setGuess] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [level, setLevel] = useState<number>()
  const [found, setFound] = useState<Omit<Checked, 'level'>>()
  const manual = !w0
  const ready = word.trim() && sentence.trim() && guess.trim()

  const check = async () => {
    setBusy(true)
    setError('')
    try {
      if (book.private) {
        if (!deviceReady()) throw new Error('This book is private, so only the on-device model can help. Load it under You, then try again.')
        setFound(await meaningOnDevice(word.trim(), sentence.trim()))
      } else {
        const { level, ...rest } = await api.checkWord({ word: word.trim(), sentence: sentence.trim(), guess: guess.trim(), lang: profile.lang })
        setLevel(level)
        setFound(rest)
      }
    } catch (e) {
      setError(errorText(e))
    }
    setBusy(false)
  }
  const keep = async () => {
    const now = Date.now()
    await db.words.add({
      word: word.trim(), sentence: sentence.trim(), bookId: book.id, page, guess: guess.trim(), level: level!,
      meaning: found!.meaning, inSentence: found!.in_this_sentence, workExample: found!.work_example, everydayExample: found!.everyday_example,
      ownLanguage: found!.ownLanguage, onDevice: book.private, uses: [], addedAt: now, ...nextPractice(-1, true, now),
    })
    onClose()
  }

  return (
    <Sheet title={found ? word : manual ? 'Add a word' : word} onClose={onClose}>
      {manual && !found ? (
        <>
          <label className="field"><span>Word</span><input value={word} maxLength={60} onChange={(e) => setWord(e.target.value)} /></label>
          <label className="field"><span>The sentence it came from</span><textarea rows={3} value={sentence} maxLength={600} onChange={(e) => setSentence(e.target.value)} /></label>
        </>
      ) : <blockquote><Marked sentence={sentence} word={word} /></blockquote>}

      {!found ? (
        <form onSubmit={(e) => (e.preventDefault(), ready && !busy && void check())}>
          <label className="field"><span>What do you think it means here?</span>
            <textarea rows={2} value={guess} maxLength={400} onChange={(e) => setGuess(e.target.value)} placeholder="Your own words, in any language" />
          </label>
          <div className="row">
            <button className="primary" disabled={!ready || busy}>{busy ? 'Checking' : 'Check my guess'}</button>
            {!book.private && <VoiceInput onText={setGuess} disabled={busy} />}
          </div>
        </form>
      ) : (
        <>
          {level !== undefined && !book.private && (
            <div className="verdict" data-level={level}><div className="pips" aria-hidden="true">{[0, 1, 2, 3].map((i) => <i key={i} data-on={i <= level} />)}</div><strong>{LEVELS[level]}</strong></div>
          )}
          <dl className="meaning">
            <div><dt>You said</dt><dd>{guess}</dd></div>
            <div><dt>It means{book.private && <em className="tag">On-device</em>}</dt><dd className="strong">{found.meaning}</dd></div>
            {found.ownLanguage && <div><dt>In your language</dt><dd lang={profile.lang.slice(0, 2)}>{found.ownLanguage}</dd></div>}
            {found.in_this_sentence && <div><dt>Why here</dt><dd>{found.in_this_sentence}</dd></div>}
          </dl>
          {book.private && (
            <><p>The on-device model is small and can be wrong, so you decide. How close was your guess?</p>
              <Choice name="How close" value={level} options={LEVELS.map((label, value) => ({ value, label }))} onChange={setLevel} /></>
          )}
          <div className="row">
            <button className="primary" disabled={level === undefined} onClick={keep}>Keep this word</button>
            {!book.private && <Speak text={`${word}. ${found.meaning}`} lang={book.lang} label="Hear it" />}
          </div>
        </>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </Sheet>
  )
}

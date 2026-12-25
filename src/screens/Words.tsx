import { useState } from 'react'
import { api, errorText } from '../lib/api'
import { db, practised, type Book, type Word } from '../lib/db'
import { Choice, Sheet, Speak, VoiceInput } from '../ui/bits'
import { LEVELS, Marked } from '../ui/WordSheet'

const SETTINGS = [
  { value: 'work', label: 'At work', hint: 'A line in an email or a meeting' },
  { value: 'talk', label: 'With a friend', hint: 'Something you might say' },
  { value: 'story', label: 'In a story', hint: 'One line, invented' },
]
const OWNED = 3

function Practice({ word, isPrivate, onClose }: { word: Word; isPrivate: boolean; onClose: () => void }) {
  const [setting, setSetting] = useState(SETTINGS.find((s) => !word.uses.includes(s.value))?.value ?? 'work')
  const [sentence, setSentence] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<{ correct: boolean; natural: boolean }>()
  const [sure, setSure] = useState(false)
  const check = async () => {
    setBusy(true)
    setError('')
    try {
      const r = await api.useWord({ word: word.word, meaning: word.meaning, sentence })
      await practised(word, setting, r.correct)
      setResult(r)
    } catch (e) {
      setError(errorText(e))
    }
    setBusy(false)
  }
  const example = setting === 'work' ? word.workExample : setting === 'talk' ? word.everydayExample : ''
  return (
    <Sheet title={word.word} onClose={onClose}>
      <blockquote><Marked sentence={word.sentence} word={word.word} /></blockquote>
      <dl className="meaning">
        <div><dt>It means{word.onDevice && <em className="tag">On-device</em>}</dt><dd className="strong">{word.meaning}</dd></div>
        {word.ownLanguage && <div><dt>In your language</dt><dd>{word.ownLanguage}</dd></div>}
        <div><dt>Your first guess</dt><dd>{word.guess} <span className="soft">({LEVELS[word.level]?.toLowerCase()})</span></dd></div>
      </dl>
      {isPrivate ? <p className="soft">This word came from a private book, so Thal does not send it out for practice.</p> : !result ? (
        <form onSubmit={(e) => (e.preventDefault(), sentence.trim() && !busy && void check())}>
          <h3>Now use it</h3>
          <Choice name="Where" value={setting} options={SETTINGS.map((s) => ({ ...s, label: word.uses.includes(s.value) ? `${s.label} (done)` : s.label }))} onChange={setSetting} />
          <label className="field"><span>Your sentence</span><textarea rows={2} maxLength={400} value={sentence} onChange={(e) => setSentence(e.target.value)} /></label>
          <div className="row"><button className="primary" disabled={!sentence.trim() || busy}>{busy ? 'Checking' : 'Check'}</button><VoiceInput onText={setSentence} terms={[word.word]} disabled={busy} /></div>
        </form>
      ) : (
        <div className="notice" role="status">
          <p><strong>{result.correct ? (result.natural ? 'That works.' : 'Right meaning, slightly unusual phrasing.') : 'That is not quite how the word is used.'}</strong></p>
          {example && <p>One way to say it: {example}</p>}
          <div className="row"><button className="primary" onClick={onClose}>Done</button><button className="quiet" onClick={() => (setResult(undefined), setSentence(''))}>Try another</button>{example && <Speak text={example} lang="en-IN" />}</div>
        </div>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      <button className="link danger" onClick={() => (sure ? void db.words.delete(word.id).then(onClose) : setSure(true))}>{sure ? 'Tap again to delete this word for good' : 'Delete this word'}</button>
    </Sheet>
  )
}

export function Words({ words, books, open, go }: { words: Word[]; books: Book[]; open?: number; go: (to: string) => void }) {
  const word = words.find((w) => w.id === open)
  const owned = words.filter((w) => w.uses.length >= OWNED).length
  return (
    <main className="page">
      <header className="page-head"><h1>Words</h1>{words.length > 0 && <p className="soft">{words.length} kept, {owned} yours</p>}</header>
      {!words.length ? <p className="empty-note">No words yet. Open a book, tap a word you are unsure of, and guess before you look.</p> : (
        <ul className="word-list">
          {words.map((w) => (
            <li key={w.id}><button onClick={() => go(`/words/${w.id}`)}>
              <strong>{w.word}</strong><span>{w.meaning}</span>
              <span className="uses" aria-label={`Used in ${w.uses.length} of ${OWNED} settings`}>{SETTINGS.map((s) => <i key={s.value} data-on={w.uses.includes(s.value)} />)}</span>
            </button></li>
          ))}
        </ul>
      )}
      {words.length > 0 && <p className="soft">A word is yours once you have used it at work, with a friend and in a story.</p>}
      {word && <Practice key={word.id} word={word} isPrivate={word.onDevice || !!books.find((b) => b.id === word.bookId)?.private} onClose={() => go('/words')} />}
    </main>
  )
}

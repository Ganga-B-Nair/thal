import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api, errorText, readPhoto, say, shrinkPhoto, stopSpeaking } from '../lib/api'
import { db, setRead, type Book, type Profile } from '../lib/db'
import { deviceReady, recapOnDevice } from '../lib/device'
import { openPdf, pageText, pdfjs, readPagesText, type Pdf } from '../lib/pdf'
import { sizeLabel, thicknessOf } from '../lib/plan'
import { blocksToText, isPageNumber, joinItems, listenPieces, sentenceAt, wordAt, type Item, type PageText } from '../lib/text'
import { Edge, Icon, Sheet, Speak, VoiceInput } from '../ui/bits'
import { Checkpoint } from '../ui/Checkpoint'
import { WordSheet } from '../ui/WordSheet'

function caretAt(x: number, y: number): { node: Node; offset: number } | null {
  const d = document as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null }
  const p = d.caretPositionFromPoint?.(x, y)
  if (p) return { node: p.offsetNode, offset: p.offset }
  const r = document.caretRangeFromPoint?.(x, y)
  return r ? { node: r.startContainer, offset: r.startOffset } : null
}

type Pick = { word: string; sentence: string }

/** The page exactly as printed, with an invisible text layer so any word can be tapped. */
function PrintedPage({ doc, page, onPick, onEmpty }: { doc: Pdf; page: number; onPick: (p: Pick) => void; onEmpty: (canvas: HTMLCanvasElement | null) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const layer = useRef<HTMLDivElement>(null)
  const text = useRef<{ page: PageText; divs: HTMLElement[] } | null>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e!.contentRect.width)))
    ro.observe(box.current!)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    if (!width) return
    let off = false
    let task: ReturnType<Awaited<ReturnType<Pdf['getPage']>>['render']> | undefined
    void (async () => {
      const p = await doc.getPage(page)
      const base = p.getViewport({ scale: 1 })
      const scale = Math.min(width, 720) / base.width
      const vp = p.getViewport({ scale })
      const dpr = Math.min(devicePixelRatio || 1, 2)
      if (off) return
      const c = canvas.current!
      c.width = Math.floor(vp.width * dpr)
      c.height = Math.floor(vp.height * dpr)
      c.style.width = `${vp.width}px`
      c.style.height = `${vp.height}px`
      task = p.render({ canvas: c, viewport: vp, transform: [dpr, 0, 0, dpr, 0, 0] })
      await task.promise
      const content = await p.getTextContent()
      if (off) return
      const l = layer.current!
      l.replaceChildren()
      l.style.setProperty('--total-scale-factor', String(scale))
      const tl = new pdfjs.TextLayer({ textContentSource: content, container: l, viewport: vp })
      await tl.render()
      if (off) return
      const joined = joinItems(content.items.filter((i): i is typeof i & Item => 'str' in i))
      text.current = { page: joined, divs: tl.textDivs }
      onEmpty(joined.text.trim() ? null : c)
    })().catch((e) => { if (!off && e?.name !== 'RenderingCancelledException') console.error(e) })
    return () => {
      off = true
      task?.cancel()
    }
  }, [doc, page, width, onEmpty])

  const tap = (e: React.MouseEvent) => {
    const caret = caretAt(e.clientX, e.clientY)
    const t = text.current
    if (!caret || !t || !(e.target instanceof HTMLElement) || !layer.current!.contains(caret.node)) return
    const i = t.divs.findIndex((d) => d.contains(caret.node))
    if (i < 0) return
    const at = t.page.starts[i]! + caret.offset
    const w = wordAt(t.page.text, at)
    if (w) onPick({ word: w.word, sentence: sentenceAt(t.page.text, w.start) })
  }
  return (
    <div className="printed" ref={box}>
      <div className="sheet-of-paper"><canvas ref={canvas} /><div className="textLayer" ref={layer} onClick={tap} /></div>
    </div>
  )
}

/** The same words in larger type for small screens. Nothing is reworded. */
export function Words({ text, playing, onPick }: { text: string; playing?: string; onPick: (p: Pick) => void }) {
  const paras = useMemo(() => text.split(/\n{2,}/).map((p) => p.trim()).filter((p) => p && !isPageNumber(p)), [text])
  return (
    <div className="flowing">
      {paras.map((p, i) => (
        <p key={i} data-on={!!playing && p.replace(/\s+/g, ' ').includes(playing)} onClick={(e) => {
          const c = caretAt(e.clientX, e.clientY)
          if (!c || c.node.parentNode !== e.currentTarget) return
          const w = wordAt(p, c.offset)
          if (w) onPick({ word: w.word, sentence: sentenceAt(p, w.start) })
        }}>{p}</p>
      ))}
    </div>
  )
}

export function Ask({ book, profile, passage, onClose }: { book: Book; profile: Profile; passage: string; onClose: () => void }) {
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const go = async () => {
    setBusy(true)
    setError('')
    setAnswer('')
    try { setAnswer((await api.ask({ passage: passage.slice(0, 6000), question, lang: profile.lang })).answer) } catch (e) { setError(errorText(e)) }
    setBusy(false)
  }
  return (
    <Sheet title="Ask about this page" onClose={onClose}>
      {book.private ? <p>This book is private, so its pages are not sent anywhere. You can still tap a word and use the on-device model.</p> : (
        <>
          <form onSubmit={(e) => (e.preventDefault(), question.trim() && !busy && void go())}>
            <label className="field"><span>Your question, in any language</span><textarea rows={2} maxLength={400} value={question} onChange={(e) => setQuestion(e.target.value)} /></label>
            <div className="row"><button className="primary" disabled={!question.trim() || busy}>{busy ? 'Looking' : 'Ask'}</button><VoiceInput onText={setQuestion} disabled={busy} /></div>
          </form>
          {answer && <div className="answer"><p lang={profile.lang.slice(0, 2)}>{answer}</p><Speak key={answer} text={answer} lang={profile.lang} /></div>}
          {error && <p className="error" role="alert">{error}</p>}
        </>
      )}
    </Sheet>
  )
}

function Recap({ book, profile, onClose }: { book: Book; profile: Profile; onClose: () => void }) {
  const [recap, setRecap] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    let off = false
    void (async () => {
      const pages = await readPagesText(book.id, 1, book.read, 9000, false)
      if (!pages) throw new Error('Thal has no text for the pages you have read, so it cannot recap them.')
      if (book.private && !deviceReady()) throw new Error('This book is private, so only the on-device model can recap it. Load it under You, then try again.')
      const r = book.private ? await recapOnDevice(pages) : (await api.recap({ pages, lang: profile.lang })).recap
      if (!off) setRecap(r)
    })().catch((e) => !off && setError(errorText(e)))
    return () => void (off = true)
  }, [book.id])
  return (
    <Sheet title="Where was I?" onClose={onClose}>
      {!recap && !error && <p className="soft">Reading back over your last pages.</p>}
      {recap && <><p className="strong" lang={book.private ? 'en' : profile.lang.slice(0, 2)}>{recap}</p><p className="soft">From pages up to {book.read}, which you have already read.{book.private && ' Written by the on-device model, which can be wrong.'}</p>
        {!book.private && <Speak text={recap} lang={profile.lang} />}</>}
      {error && <p className="error" role="alert">{error}</p>}
    </Sheet>
  )
}

export function Reader({ book, profile, onLeave }: { book: Book; profile: Profile; onLeave: () => void }) {
  const [doc, setDoc] = useState<Pdf>()
  const [failed, setFailed] = useState('')
  const [page, setPage] = useState(() => Math.min(book.read + 1, book.pages))
  const [view, setView] = useState<'printed' | 'words'>(() => (innerWidth < 700 ? 'words' : 'printed'))
  const [text, setText] = useState<string>()
  const [scan, setScan] = useState<HTMLCanvasElement | null>(null)
  const [reading, setReading] = useState(false)
  const [error, setError] = useState('')
  const [pick, setPick] = useState<Pick>()
  const [sheet, setSheet] = useState<'ask' | 'recap' | 'word'>()
  const [quarter, setQuarter] = useState<number>()
  const [focus, setFocus] = useState(false)
  const [piece, setPiece] = useState(0)
  const [playing, setPlaying] = useState(false)
  const since = useRef(Date.now())
  const top = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let off = false
    openPdf(book.id).then((d) => !off && setDoc(d), (e) => !off && setFailed(errorText(e)))
    return () => {
      off = true
      stopSpeaking()
    }
  }, [book.id])
  useEffect(() => {
    since.current = Date.now()
    setText(undefined)
    setScan(null)
    setError('')
    setPiece(0)
    stopSpeaking()
    top.current?.scrollIntoView()
    if (!doc) return
    let off = false
    pageText(book.id, page, doc).then((t) => !off && setText(t), (e) => !off && setError(errorText(e)))
    return () => void (off = true)
  }, [doc, page, book.id])

  const goNext = useCallback(async () => {
    if (page === book.read + 1) {
      // Count at most three minutes a page, so a book left open does not distort the measured pace.
      const seconds = Math.min((Date.now() - since.current) / 1000, 180)
      const crossed = await setRead(book.id, page, seconds)
      if (crossed.length) setQuarter(crossed.at(-1))
    }
    if (page < book.pages) setPage(page + 1)
  }, [page, book])
  const goBack = useCallback(() => setPage((p) => Math.max(1, p - 1)), [])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]') || (e.target as HTMLElement).closest('input,textarea,select')) return
      if (e.key === 'ArrowRight') void goNext()
      if (e.key === 'ArrowLeft') goBack()
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [goNext, goBack])

  const pieces = useMemo(() => listenPieces(text ?? ''), [text])
  const listen = async () => {
    if (playing) return stopSpeaking()
    setError('')
    setPlaying(true)
    try {
      await say(pieces[piece]!, book.lang)
      setPiece((p) => Math.min(p + 1, pieces.length))
    } catch (e) {
      setError(errorText(e))
    }
    setPlaying(false)
  }
  const readScan = async () => {
    setReading(true)
    setError('')
    try {
      const p = await doc!.getPage(page)
      const vp = p.getViewport({ scale: 1600 / Math.max(p.getViewport({ scale: 1 }).height, 1) })
      const c = document.createElement('canvas')
      c.width = vp.width
      c.height = vp.height
      await p.render({ canvas: c, viewport: vp }).promise
      const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/jpeg', 0.85))
      const t = blocksToText(await readPhoto(await shrinkPhoto(blob), book.lang))
      if (!t) throw new Error('Document AI found no text on this page.')
      await db.pages.put({ bookId: book.id, page, text: t })
      setText(t)
      setView('words')
    } catch (e) {
      setError(errorText(e))
    }
    setReading(false)
  }

  if (failed) return <main className="page"><button className="quiet" onClick={onLeave}><Icon name="back" />Back</button><p className="error" role="alert">{failed}</p></main>
  const size = sizeLabel(thicknessOf(book, book.read))
  const ahead = page > book.read + 1
  const noText = text === ''
  return (
    <main className="reader" data-shelf={book.shelf}>
      <header className="reader-top" ref={top}>
        <button className="icon-btn" aria-label="Back to today" onClick={onLeave}><Icon name="back" /></button>
        <div><strong>{book.title}</strong><span>Page {page} of {book.pages}{book.private && ' · Private'}</span></div>
        <div className="seg" role="group" aria-label="View">
          <button aria-pressed={view === 'printed'} onClick={() => setView('printed')}>Page</button>
          <button aria-pressed={view === 'words'} onClick={() => setView('words')}>Large text</button>
        </div>
      </header>

      <div className="reader-tools">
        {!book.private && pieces.length > 0 && <button className="quiet" disabled={piece >= pieces.length && !playing} onClick={listen}><Icon name={playing ? 'stop' : 'sound'} />{playing ? 'Stop' : piece === 0 ? 'Listen' : piece < pieces.length ? 'Next paragraph' : 'Page heard'}</button>}
        {text && <button className="quiet" onClick={() => setSheet('ask')}>Ask</button>}
        {book.read > 0 && <button className="quiet" onClick={() => setSheet('recap')}>Where was I?</button>}
        <button className="quiet" onClick={() => setSheet('word')}><Icon name="plus" />Word</button>
        {view === 'words' && <button className="quiet" aria-pressed={focus} onClick={() => setFocus(!focus)}>Focus</button>}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {ahead && <p className="notice">You have jumped ahead. These pages are not counted yet. <button className="link" onClick={async () => { const c = await setRead(book.id, page - 1); if (c.length) setQuarter(c.at(-1)) }}>I have read up to page {page - 1}</button></p>}

      <div className="reading" data-focus={focus && view === 'words'}>
        {!doc && <p className="soft">Opening the book.</p>}
        {doc && (view === 'printed' || noText) && <PrintedPage doc={doc} page={page} onPick={setPick} onEmpty={setScan} />}
        {doc && view === 'words' && text && <Words text={text} playing={playing ? pieces[piece] : undefined} onPick={setPick} />}
        {noText && !book.private && (scan || view === 'words') && (
          <p className="notice">This page is a scan, so its words cannot be tapped yet. <button className="link" disabled={reading} onClick={readScan}>{reading ? 'Reading the page' : 'Read this page with Document AI'}</button></p>
        )}
      </div>

      <footer className="reader-foot">
        <Edge fraction={book.read / book.pages} shelf={book.shelf} height={26} />
        <div>
          <button className="quiet" disabled={page === 1} onClick={goBack}><Icon name="back" />Back</button>
          <span className="measure-small"><b>{size.value}</b> {size.unit}</span>
          <button className="primary" disabled={page === book.pages && book.read === book.pages} onClick={goNext}>{page === book.pages ? (book.read === book.pages ? 'Finished' : 'Finish') : 'Next'}<Icon name="next" /></button>
        </div>
      </footer>

      {pick && <WordSheet {...pick} page={page} book={book} profile={profile} onClose={() => setPick(undefined)} />}
      {sheet === 'word' && <WordSheet word="" sentence="" page={page} book={book} profile={profile} onClose={() => setSheet(undefined)} />}
      {sheet === 'ask' && <Ask book={book} profile={profile} passage={text ?? ''} onClose={() => setSheet(undefined)} />}
      {sheet === 'recap' && <Recap book={book} profile={profile} onClose={() => setSheet(undefined)} />}
      {quarter && <Checkpoint book={book} quarter={quarter} profile={profile} onClose={() => setQuarter(undefined)} onGoTo={setPage} />}
    </main>
  )
}

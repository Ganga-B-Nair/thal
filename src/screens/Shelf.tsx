import { useState } from 'react'
import { LANGUAGES, type Lang } from '../../server/languages'
import { errorText } from '../lib/api'
import { db, removeBook, type Book, type Shelf as ShelfId } from '../lib/db'
import { inspectPdf } from '../lib/pdf'
import { sizeLabel, thicknessOf } from '../lib/plan'
import { Choice, Edge, Icon, Sheet } from '../ui/bits'
import { COVERS } from '../ui/covers'

export const SHELVES = [
  { value: 'mine' as const, label: 'For me', hint: 'Books you enjoy' },
  { value: 'work' as const, label: 'For work', hint: 'Papers, reports, study' },
]

export function AddBook({ onClose, onAdded }: { onClose: () => void; onAdded: (id: number) => void }) {
  const [step, setStep] = useState<'kind' | 'about' | 'before'>('kind')
  const [file, setFile] = useState<File>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [f, setF] = useState({ title: '', author: '', pages: '', mm: '', shelf: 'mine' as ShelfId, private: false, lang: 'en-IN' as Lang, read: '', why: '', hope: '' })
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }))

  const choosePdf = async (pdf?: File) => {
    if (!pdf) return
    setBusy(true)
    setError('')
    try {
      const i = await inspectPdf(pdf)
      setFile(pdf)
      set({ title: i.title, author: i.author, pages: String(i.pages) })
      setStep('about')
    } catch (e) {
      setError(errorText(e))
    }
    setBusy(false)
  }
  const sample = async () => {
    setBusy(true)
    const res = await fetch('/ferry.pdf')
    await choosePdf(new File([await res.blob()], 'The Last Ferry at Kadavu.pdf', { type: 'application/pdf' }))
  }
  const pages = Number(f.pages)
  const read = Number(f.read || 0)
  const ok = f.title.trim() && pages >= 1 && pages <= 5000 && read >= 0 && read <= pages
  const save = async () => {
    setBusy(true)
    try {
      const now = Date.now()
      const id = await db.transaction('rw', db.books, db.files, async () => {
        const id = await db.books.add({
          title: f.title.trim(), author: f.author.trim(), shelf: f.shelf, kind: file ? 'pdf' : 'paper', pages, read,
          thicknessMm: Number(f.mm) > 0 ? Number(f.mm) : undefined, private: f.shelf === 'work' && f.private, lang: f.lang,
          cover: Math.floor(Math.random() * COVERS.length), why: f.why.trim(), hope: f.hope.trim(),
          quarters: [1, 2, 3, 4].filter((q) => read >= (pages * q) / 4), addedAt: now, openedAt: now,
        })
        if (file) await db.files.put({ bookId: id as number, data: file })
        return id as number
      })
      void navigator.storage?.persist?.()
      onAdded(id)
    } catch (e) {
      setError((e as Error).name === 'QuotaExceededError' ? 'There is not enough space on this device for that PDF.' : errorText(e))
      setBusy(false)
    }
  }
  return (
    <Sheet title={step === 'before' ? 'Before you start' : 'Add a book'} onClose={onClose}>
      {step === 'kind' && (
        <div className="kinds">
          <label className="kind"><strong>A PDF</strong><span>Stays on this device</span><input type="file" accept="application/pdf,.pdf" disabled={busy} onChange={(e) => void choosePdf(e.target.files?.[0])} /></label>
          <button className="kind" onClick={() => (setFile(undefined), setStep('about'))}><strong>A paper book</strong><span>Thal keeps its thickness for you</span></button>
          <button className="kind" disabled={busy} onClick={sample}><strong>The short story that comes with Thal</strong><span>A quick way to look around</span></button>
        </div>
      )}
      {step === 'about' && (
        <form onSubmit={(e) => (e.preventDefault(), ok && setStep('before'))}>
          <label className="field"><span>Title</span><input value={f.title} maxLength={120} onChange={(e) => set({ title: e.target.value })} /></label>
          <label className="field"><span>Author, if you like</span><input value={f.author} maxLength={80} onChange={(e) => set({ author: e.target.value })} /></label>
          <div className="two">
            <label className="field"><span>Pages</span><input inputMode="numeric" value={f.pages} readOnly={!!file} onChange={(e) => set({ pages: e.target.value.replace(/\D/g, '') })} /></label>
            <label className="field"><span>Already read</span><input inputMode="numeric" value={f.read} placeholder="0" onChange={(e) => set({ read: e.target.value.replace(/\D/g, '') })} /></label>
            {!file && <label className="field"><span>Thickness in mm, if measured</span><input inputMode="decimal" value={f.mm} placeholder={pages ? (pages / 20).toFixed(1) : ''} onChange={(e) => set({ mm: e.target.value.replace(/[^\d.]/g, '') })} /></label>}
            <label className="field"><span>Language of the book</span><select value={f.lang} onChange={(e) => set({ lang: e.target.value as Lang })}>{Object.entries(LANGUAGES).map(([v, l]) => <option key={v} value={v}>{l.name}</option>)}</select></label>
          </div>
          <Choice name="Shelf" value={f.shelf} options={SHELVES} onChange={(shelf) => set({ shelf })} />
          {f.shelf === 'work' && <label className="check"><input type="checkbox" checked={f.private} onChange={(e) => set({ private: e.target.checked })} /><span><strong>Private</strong> Its text never leaves this device. Voice, questions and Sarvam’s help are off for this book.</span></label>}
          <button className="primary" disabled={!ok}>Next</button>
        </form>
      )}
      {step === 'before' && (
        <form onSubmit={(e) => (e.preventDefault(), !busy && void save())}>
          <p className="soft">Two quick thoughts, if you want. You will see the second one again when you finish.</p>
          <label className="field"><span>What do you already know about it?</span><textarea rows={2} maxLength={400} value={f.why} onChange={(e) => set({ why: e.target.value })} /></label>
          <label className="field"><span>What do you hope it gives you?</span><textarea rows={2} maxLength={400} value={f.hope} onChange={(e) => set({ hope: e.target.value })} /></label>
          <div className="row"><button className="primary" disabled={busy}>Start reading</button><button type="button" className="quiet" onClick={() => setStep('about')}>Back</button></div>
        </form>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </Sheet>
  )
}

function EditBook({ book, onClose }: { book: Book; onClose: () => void }) {
  const [sure, setSure] = useState(false)
  return (
    <Sheet title={book.title} onClose={onClose}>
      <Choice name="Shelf" value={book.shelf} options={SHELVES} onChange={(shelf) => void db.books.update(book.id, { shelf, private: shelf === 'work' && book.private })} />
      <p className="soft">Pages you have already read stay on the shelf they were read for.</p>
      {book.shelf === 'work' && <label className="check"><input type="checkbox" checked={book.private} onChange={(e) => void db.books.update(book.id, { private: e.target.checked })} /><span><strong>Private</strong> Its text never leaves this device from now on.</span></label>}
      {!sure ? <button className="quiet danger" onClick={() => setSure(true)}>Remove this book</button> : (
        <div className="notice"><p>Remove {book.title}{book.kind === 'pdf' && ' and its PDF'} from Thal? Your stack and words stay. This cannot be undone.</p>
          <div className="row"><button className="primary danger" onClick={() => void removeBook(book.id).then(onClose)}>Remove</button><button className="quiet" onClick={() => setSure(false)}>Keep it</button></div></div>
      )}
    </Sheet>
  )
}

export function Shelf({ books, onOpen, onAdd }: { books: Book[]; onOpen: (id: number) => void; onAdd: () => void }) {
  const [edit, setEdit] = useState<number>()
  const editing = books.find((b) => b.id === edit)
  return (
    <main className="page">
      <header className="page-head"><h1>Shelf</h1><button className="primary" onClick={onAdd}><Icon name="plus" />Add a book</button></header>
      {SHELVES.map((s) => {
        const list = books.filter((b) => b.shelf === s.value)
        return (
          <section key={s.value} className="pile">
            <h2>{s.label}</h2>
            {!list.length && <p className="soft">Nothing here yet.</p>}
            {list.map((b) => {
              const mm = thicknessOf(b)
              const t = sizeLabel(mm)
              return (
                <div className="slab" key={b.id}>
                  <button className="slab-open" style={{ background: COVERS[b.cover % COVERS.length], minHeight: Math.min(58 + mm * 1.6, 120) }} onClick={() => onOpen(b.id)}>
                    <strong>{b.title}</strong><span>{b.finishedAt ? 'Finished' : `Page ${b.read} of ${b.pages}`} · {t.value} {t.unit}{b.kind === 'paper' && ' · Paper'}{b.private && ' · Private'}</span>
                    <Edge fraction={b.read / b.pages} shelf={b.shelf} height={14} />
                  </button>
                  <button className="quiet" aria-label={`Change ${b.title}`} onClick={() => setEdit(b.id)}>Change</button>
                </div>
              )
            })}
          </section>
        )
      })}
      {editing && <EditBook book={editing} onClose={() => setEdit(undefined)} />}
    </main>
  )
}

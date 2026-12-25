import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import { db } from './db'
import { joinItems, type Item } from './text'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
export { pdfjs }
export type Pdf = pdfjs.PDFDocumentProxy

let open: { id: number; doc: Promise<Pdf> } | null = null

export async function openPdf(bookId: number): Promise<Pdf> {
  if (open?.id === bookId) return open.doc
  const old = open
  const doc = (async () => {
    const file = await db.files.get(bookId)
    if (!file) throw new Error('The PDF for this book is not on this device. Add it again to keep reading.')
    return pdfjs.getDocument({ data: await file.data.arrayBuffer() }).promise
  })()
  open = { id: bookId, doc }
  void old?.doc.then((d) => d.loadingTask.destroy()).catch(() => {})
  doc.catch(() => (open = null))
  return doc
}

export async function inspectPdf(file: File) {
  let doc: Pdf
  try {
    doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise
  } catch (e) {
    if ((e as Error).name === 'PasswordException') throw new Error('This PDF has a password. Save a copy without one, then add that.')
    throw new Error('This file could not be opened as a PDF. Choose another one.')
  }
  const info = (await doc.getMetadata().catch(() => null))?.info as { Title?: string; Author?: string } | undefined
  const pages = doc.numPages
  await doc.loadingTask.destroy()
  const fromName = file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim()
  const title = info?.Title?.trim()
  return { pages, title: title && !/^(untitled|microsoft word)/i.test(title) ? title : fromName, author: info?.Author?.trim() ?? '' }
}

/** A page's own text, or text read earlier from a scan. Empty for a scan not read yet. */
export async function pageText(bookId: number, page: number, doc?: Pdf): Promise<string> {
  const saved = await db.pages.get([bookId, page])
  if (saved) return saved.text
  if (!doc) return ''
  const content = await (await doc.getPage(page)).getTextContent()
  const { text } = joinItems(content.items.filter((i): i is typeof i & Item => 'str' in i))
  const t = text.trim()
  if (t) await db.pages.put({ bookId, page, text: t })
  return t
}

/** Text from pages already read, newest kept first, trimmed to a budget. Used for recaps and checkpoints. */
export async function readPagesText(bookId: number, from: number, to: number, maxChars: number, spread: boolean): Promise<string> {
  const book = await db.books.get(bookId)
  const doc = book?.kind === 'pdf' ? await openPdf(bookId) : undefined
  const list = Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i)
  // Spread picks evenly across the range, so a checkpoint covers the whole quarter.
  const wanted = spread && list.length > 8 ? Array.from({ length: 8 }, (_, i) => list[Math.floor((i * (list.length - 1)) / 7)]!) : list.slice(-6)
  const each = Math.floor(maxChars / Math.max(1, wanted.length)) - 12
  const parts: string[] = []
  for (const p of wanted) {
    const t = await pageText(bookId, p, doc)
    if (t.length > 80) parts.push(`[p ${p}] ${t.slice(0, each)}`)
  }
  return parts.join('\n\n')
}

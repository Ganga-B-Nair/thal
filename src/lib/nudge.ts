// The scroll nudge. A web page cannot see other apps, so this works only in the Android app.
import { Capacitor, registerPlugin } from '@capacitor/core'
import type { Book } from './db'
import { openPdf, pageText } from './pdf'
import { sentenceAt } from './text'

export type NudgeStatus = { usage: boolean; overlay: boolean; running: boolean }
export interface NudgePlugin {
  status(): Promise<NudgeStatus>
  askUsage(): Promise<void>
  askOverlay(): Promise<void>
  start(o: { packages: string[]; title: string; line: string; read: number; bookId: number; color: string }): Promise<void>
  stop(): Promise<void>
}
export const Nudge = registerPlugin<NudgePlugin>('Nudge')
export const isAndroid = Capacitor.getPlatform() === 'android'

export const WATCHED = [
  { id: 'com.instagram.android', name: 'Instagram' },
  { id: 'com.google.android.youtube', name: 'YouTube' },
  { id: 'com.facebook.katana', name: 'Facebook' },
  { id: 'com.snapchat.android', name: 'Snapchat' },
]

const SAVED = 'thal-nudge'
export const watchedApps = (): string[] => JSON.parse(localStorage.getItem(SAVED) ?? '["com.instagram.android"]')

/** Start the nudge, or hand it the reader's latest place in the book. */
export async function startNudge(book: Book | undefined, packages = watchedApps()) {
  let line = ''
  // The next line of the book is shown over other apps, so a private book never offers one.
  if (book && !book.private && book.read < book.pages) {
    const page = book.read + 1
    line = sentenceAt(await pageText(book.id, page, book.kind === 'pdf' ? await openPdf(book.id) : undefined), 0, 160)
  }
  await Nudge.start({ packages, title: book?.title ?? 'Your book', line, read: book ? book.read / book.pages : 0, bookId: book?.id ?? 0, color: book?.shelf === 'work' ? '#2f4aa8' : '#d42e57' })
  localStorage.setItem(SAVED, JSON.stringify(packages))
}

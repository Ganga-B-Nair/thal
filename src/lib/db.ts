// Everything a reader does is saved in their own browser. There is no account.
import Dexie, { type EntityTable, type Table } from 'dexie'
import { nextPractice, quartersCrossed, type Log } from './plan'
import type { Lang } from '../../server/languages'

export type Shelf = 'work' | 'mine'
export type Look = { skin: number; face: number; hair: number; hairColor: number; outfit: number; companion: number }
export type Profile = {
  id: 1
  name: string
  often: string
  minutes: number
  days: number
  mineTarget: number // percent of pages read for yourself
  lang: Lang
  stops: string
  genre: string
  look: Look
  startedAt: number
  monthly: number
  nextChapterAt: number
}
export type Book = {
  id: number
  title: string
  author: string
  shelf: Shelf
  kind: 'pdf' | 'paper'
  pages: number
  read: number // pages finished
  thicknessMm?: number
  private: boolean
  lang: Lang
  cover: number
  why: string
  hope: string
  quarters: number[]
  addedAt: number
  openedAt: number
  finishedAt?: number
}
export type Progress = Log & { id: number; bookId: number }
export type Word = {
  id: number
  word: string
  sentence: string
  bookId: number
  page: number
  guess: string
  level: number
  meaning: string
  inSentence: string
  workExample: string
  everydayExample: string
  ownLanguage: string | null
  onDevice: boolean
  uses: string[]
  step: number
  due: number
  addedAt: number
}
export type Chapter = { number: number; title: string; story: string; soFar: string; words: string[]; at: number }

export const db = new Dexie('thal') as Dexie & {
  profile: EntityTable<Profile, 'id'>
  books: EntityTable<Book, 'id'>
  files: Table<{ bookId: number; data: Blob }, number>
  pages: Table<{ bookId: number; page: number; text: string }, [number, number]>
  progress: EntityTable<Progress, 'id'>
  words: EntityTable<Word, 'id'>
  chapters: Table<Chapter, number>
}
db.version(1).stores({
  profile: 'id',
  books: '++id, openedAt',
  files: 'bookId',
  pages: '[bookId+page], bookId',
  progress: '++id, bookId, at',
  words: '++id, word, bookId, due, addedAt',
  chapters: 'number',
})

/** Move a book forward, or correct it. Returns the quarter marks passed. */
export async function setRead(bookId: number, to: number, seconds = 0): Promise<number[]> {
  return db.transaction('rw', db.books, db.progress, async () => {
    const book = await db.books.get(bookId)
    if (!book) return []
    const read = Math.min(Math.max(Math.round(to), 0), book.pages)
    if (read === book.read) return []
    const now = Date.now()
    await db.progress.add({ bookId, at: now, pages: read - book.read, seconds: read > book.read ? seconds : 0, shelf: book.shelf })
    const crossed = quartersCrossed(book.read, read, book.pages).filter((q) => !book.quarters.includes(q))
    await db.books.update(bookId, {
      read,
      openedAt: now,
      quarters: [...book.quarters, ...crossed],
      finishedAt: read === book.pages ? (book.finishedAt ?? now) : undefined,
    })
    return crossed
  })
}

export async function practised(word: Word, setting: string, wentWell: boolean) {
  await db.words.update(word.id, {
    ...nextPractice(word.step, wentWell, Date.now()),
    uses: wentWell && !word.uses.includes(setting) ? [...word.uses, setting] : word.uses,
  })
}

export async function removeBook(id: number) {
  // Pages already read stay in the year's total, so removing a book never makes the stack thinner.
  await db.transaction('rw', db.books, db.files, db.pages, async () => {
    await db.books.delete(id)
    await db.files.delete(id)
    await db.pages.where('bookId').equals(id).delete()
  })
}

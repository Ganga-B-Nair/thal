// The arithmetic behind Thal. Pure functions, so every number on screen can be tested.
export const LEAF_MM = 0.1 // typical paper; a leaf is one sheet, so two pages
export const START_PACE = 0.9 // pages a minute, until we have measured the reader's own
export const DAY = 86_400_000

export type Sized = { pages: number; thicknessMm?: number }

export function thicknessOf(book: Sized, pages = book.pages): number {
  if (!book.pages) return 0
  const whole = book.thicknessMm ?? (book.pages / 2) * LEAF_MM
  return (whole * pages) / book.pages
}

/** 7.5 mm below 10 cm, then 12.4 cm. */
export function sizeLabel(mm: number): { value: string; unit: 'mm' | 'cm' } {
  if (mm < 100) return { value: mm < 10 ? mm.toFixed(1) : String(Math.round(mm * 10) / 10), unit: 'mm' }
  return { value: (mm / 10).toFixed(1), unit: 'cm' }
}

export function monthlyPages(minutes: number, daysAWeek: number, pace = START_PACE): number {
  const monthMinutes = (minutes * daysAWeek * 52) / 12
  return Math.max(10, Math.round((monthMinutes * pace) / 10) * 10)
}

/** Quarter marks (1 to 4) passed by moving from one page count to another. */
export function quartersCrossed(from: number, to: number, pages: number): number[] {
  if (!pages) return []
  return [1, 2, 3, 4].filter((q) => from < (pages * q) / 4 && to >= (pages * q) / 4)
}

export type Log = { at: number; pages: number; seconds: number; shelf: 'work' | 'mine' }

/** Pages a minute from timed reading, once there is enough of it to trust. */
export function measuredPace(logs: Log[]): number | null {
  const timed = logs.filter((l) => l.seconds > 0 && l.pages > 0)
  const pages = timed.reduce((n, l) => n + l.pages, 0)
  const minutes = timed.reduce((n, l) => n + l.seconds, 0) / 60
  return pages >= 10 && minutes >= 5 ? pages / minutes : null
}

export function split(logs: Log[]) {
  const work = logs.filter((l) => l.shelf === 'work').reduce((n, l) => n + l.pages, 0)
  const mine = logs.filter((l) => l.shelf === 'mine').reduce((n, l) => n + l.pages, 0)
  const total = work + mine
  return { work, mine, total, minePercent: total ? Math.round((mine / total) * 100) : null }
}

const GAPS = [1, 3, 7, 16, 35] // days between practices

export function nextPractice(step: number, wentWell: boolean, now: number) {
  const s = wentWell ? Math.min(step + 1, GAPS.length - 1) : 0
  return { step: s, due: now + GAPS[s]! * DAY }
}

export const PROLOGUE_WORDS = 3
export const CHAPTERS = 12

/** Chapter 0 opens with the first three words. Each later one opens when enough new pages are read. */
export function nextChapter(o: { written: number; words: number; totalPages: number; nextAt: number }) {
  if (o.written === 0) return { number: 0, ready: o.words >= PROLOGUE_WORDS, left: Math.max(0, PROLOGUE_WORDS - o.words), unit: 'words' as const }
  if (o.written > CHAPTERS) return null
  return { number: o.written, ready: o.totalPages >= o.nextAt, left: Math.max(0, o.nextAt - o.totalPages), unit: 'pages' as const }
}

import { expect, test } from 'vitest'
import { DAY, measuredPace, monthlyPages, nextChapter, nextPractice, quartersCrossed, sizeLabel, split, thicknessOf } from '../src/lib/plan'
import { joinItems, listenPieces, pageNumberIn, sentenceAt, wordAt } from '../src/lib/text'

test('a 300-page book is 15 mm, and a measured book uses its real thickness', () => {
  expect(thicknessOf({ pages: 300 })).toBeCloseTo(15)
  expect(thicknessOf({ pages: 300 }, 100)).toBeCloseTo(5)
  expect(thicknessOf({ pages: 200, thicknessMm: 30 }, 100)).toBeCloseTo(15)
  expect(thicknessOf({ pages: 0 })).toBe(0)
})
test('sizes switch to centimetres at 10 cm', () => {
  expect(sizeLabel(0.6)).toEqual({ value: '0.6', unit: 'mm' })
  expect(sizeLabel(99)).toEqual({ value: '99', unit: 'mm' })
  expect(sizeLabel(174)).toEqual({ value: '17.4', unit: 'cm' })
})
test('15 minutes on 5 days is about 290 pages a month', () => expect(monthlyPages(15, 5)).toBe(290))
test('quarter marks are found, including several at once and the end', () => {
  expect(quartersCrossed(20, 30, 100)).toEqual([1])
  expect(quartersCrossed(25, 26, 100)).toEqual([])
  expect(quartersCrossed(0, 100, 100)).toEqual([1, 2, 3, 4])
  expect(quartersCrossed(60, 40, 100)).toEqual([])
})
test('pace is measured only from enough timed reading', () => {
  const log = (pages: number, seconds: number) => ({ at: 0, pages, seconds, shelf: 'mine' as const })
  expect(measuredPace([log(5, 300)])).toBeNull()
  expect(measuredPace([log(12, 600), log(50, 0)])).toBeCloseTo(1.2)
})
test('corrections reduce the split instead of counting twice', () => {
  const l = (pages: number, shelf: 'work' | 'mine') => ({ at: 0, pages, seconds: 0, shelf })
  expect(split([l(40, 'work'), l(-10, 'work'), l(10, 'mine')])).toMatchObject({ work: 30, mine: 10, total: 40, minePercent: 25 })
  expect(split([]).minePercent).toBeNull()
})
test('practice moves out when it goes well and restarts when it does not', () => {
  expect(nextPractice(0, true, 0)).toEqual({ step: 1, due: 3 * DAY })
  expect(nextPractice(4, true, 0)).toEqual({ step: 4, due: 35 * DAY })
  expect(nextPractice(3, false, 0)).toEqual({ step: 0, due: DAY })
})
test('the prologue needs three words, later chapters need pages, and the year ends at 12', () => {
  expect(nextChapter({ written: 0, words: 2, totalPages: 0, nextAt: 290 })).toMatchObject({ ready: false, left: 1, unit: 'words' })
  expect(nextChapter({ written: 1, words: 9, totalPages: 290, nextAt: 290 })).toMatchObject({ number: 1, ready: true })
  expect(nextChapter({ written: 13, words: 9, totalPages: 9999, nextAt: 0 })).toBeNull()
})

const t = 'Mr. Bose was austere. “He spoke rarely!” she said.\n\nThe river, wide and sullen, moved on.'
test('a tapped word brings its whole sentence', () => {
  expect(wordAt(t, t.indexOf('austere') + 2)?.word).toBe('austere')
  expect(sentenceAt(t, t.indexOf('austere'))).toBe('Mr. Bose was austere.')
  expect(sentenceAt(t, t.indexOf('sullen'))).toBe('The river, wide and sullen, moved on.')
})
test('Malayalam and Hindi words stay whole', () => {
  const ml = 'അവൻ പുസ്തകം വായിച്ചു. മഴ പെയ്തു.'
  expect(wordAt(ml, ml.indexOf('പുസ്തകം') + 1)?.word).toBe('പുസ്തകം')
  const hi = 'वह चुप था। बारिश हुई।'
  expect(sentenceAt(hi, hi.indexOf('बारिश'))).toBe('बारिश हुई।')
})
test('PDF pieces join into lines and paragraphs without losing words', () => {
  const at = (str: string, y: number, hasEOL = false) => ({ str, hasEOL, height: 10, transform: [1, 0, 0, 1, 0, y] })
  const r = joinItems([at('The remark', 100), at('able boat', 88), at('was hid-', 76, true), at('den.', 64), at('Next day', 34)])
  expect(r.text).toBe('The remark able boat was hidden.\n\nNext day')
  expect(r.text.slice(r.starts[4]!)).toBe('Next day')
})
test('a page number is taken only from the edge of the page, and only when it is clear', () => {
  const b = (text: string, y1: number, y2: number, layout_tag = 'paragraph') => ({ text, layout_tag, bbox_norm: [0, y1, 1, y2] })
  expect(pageNumberIn([b('Some text in 1984', 0.3, 0.5), b('- 47 -', 0.93, 0.96)], 200)).toBe(47)
  expect(pageNumberIn([b('12', 0.4, 0.45)], 200)).toBeNull()
  expect(pageNumberIn([b('470', 0.93, 0.96)], 200)).toBeNull()
  expect(pageNumberIn([b('3', 0.02, 0.05), b('47', 0.93, 0.96)], 200)).toBeNull()
})

test('listening pieces keep every word, skip page numbers and stay under the limit', () => {
  const long = Array.from({ length: 40 }, (_, i) => `Sentence number ${i} has a few words.`).join(' ')
  const pieces = listenPieces(`Short one.\n\n${long}\n\n12`, 200)
  expect(pieces[0]).toBe('Short one.')
  expect(pieces.every((p) => p.length <= 200)).toBe(true)
  expect(pieces.slice(1).join(' ')).toBe(long)
})

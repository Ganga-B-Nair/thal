// Finds words and sentences in a page without changing what the author wrote.
export type Item = { str: string; hasEOL?: boolean; transform?: number[]; height?: number }
export type PageText = { text: string; starts: number[] } // starts[i] = where item i begins in text

/** Join a PDF's text pieces into readable paragraphs. The words and their order stay the same. */
export function joinItems(items: Item[]): PageText {
  let text = ''
  const starts: number[] = []
  let lineY: number | null = null
  let lineH = 0
  let brokeLine = false
  for (const it of items) {
    const y = it.transform?.[5] ?? null
    const h = it.height || lineH
    if (it.str && y !== null) {
      const gap = lineY === null ? 0 : lineY - y
      const newLine = brokeLine || (lineY !== null && Math.abs(gap) > (lineH || h) * 0.6)
      if (newLine && text) {
        if (gap > Math.max(lineH, h) * 1.75) text = text.trimEnd() + '\n\n'
        else if (/\p{L}-$/u.test(text) && /^\p{Ll}/u.test(it.str)) text = text.slice(0, -1)
        else if (!/\s$/.test(text)) text += ' '
      }
      lineY = y
      if (h) lineH = h
      brokeLine = false
    }
    starts.push(text.length)
    text += it.str
    if (it.hasEOL) brokeLine = true
  }
  return { text, starts }
}

const WORD = /[\p{L}\p{M}\p{N}\u200c\u200d]+(?:['’‑-][\p{L}\p{M}\p{N}\u200c\u200d]+)*/gu

export function wordAt(text: string, offset: number): { word: string; start: number; end: number } | null {
  for (const m of text.matchAll(WORD)) {
    if (m.index <= offset && offset <= m.index + m[0].length) return { word: m[0], start: m.index, end: m.index + m[0].length }
    if (m.index > offset) break
  }
  return null
}

const ABBREVIATION = /\b(?:Mr|Mrs|Ms|Dr|St|Prof|vs|etc|e\.g|i\.e|No|[A-Z])\.$/

export function sentenceAt(text: string, offset: number, max = 600): string {
  const isEnd = (i: number) => {
    const ch = text[i]!
    if (ch === '\n' && text[i + 1] === '\n') return true
    if (!'.!?।॥'.includes(ch)) return false
    if (ch === '.' && ABBREVIATION.test(text.slice(Math.max(0, i - 6), i + 1))) return false
    return /^["'”’)\]]*(\s|$)/.test(text.slice(i + 1, i + 6))
  }
  let start = offset
  while (start > 0 && !isEnd(start - 1)) start--
  let end = offset
  while (end < text.length && !isEnd(end)) end++
  while (end < text.length && /[.!?।॥"'”’)\]]/.test(text[end]!)) end++
  const s = text.slice(start, end).replace(/^["'”’)\]\s]+(?=\s)/, '').replace(/\s+/g, ' ').trim()
  if (s.length <= max) return s
  const at = Math.max(0, offset - start - max / 2)
  return s.slice(at, at + max).trim()
}

export type Block = { text: string; layout_tag: string; bbox_norm?: number[] }

/** The printed page number in a photographed page: a short number alone at the top or bottom. */
export function pageNumberIn(blocks: Block[], pages: number): number | null {
  const candidates = blocks.flatMap((b) => {
    const m = b.text.trim().match(/^(?:page|p\.?)?\s*[-–|[(]?\s*(\d{1,4})\s*[-–|\])]?$/i)
    if (!m) return []
    const n = Number(m[1])
    const box = b.bbox_norm
    const atEdge = /number|header|footer/i.test(b.layout_tag) || (box ? box[1]! < 0.12 || box[3]! > 0.88 : false)
    return n >= 1 && n <= pages && atEdge ? [n] : []
  })
  return candidates.length === 1 ? candidates[0]! : null
}

export const blocksToText = (blocks: Block[]) =>
  blocks
    .filter((b) => !/number|header|footer|image|picture|figure/i.test(b.layout_tag))
    .map((b) => b.text.replace(/<[^>]+>/g, ' ').replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n\n')

/** A line holding only a page number is not part of the text. */
export const isPageNumber = (p: string) => /^[-–—\s]*\d{1,4}[-–—\s]*$/.test(p)

/** Pieces to read aloud, one at a time, so a listener pays only for what they hear. */
export function listenPieces(text: string, max = 700): string[] {
  return text.split(/\n{2,}/).flatMap((para) => {
    const p = para.replace(/\s+/g, ' ').trim()
    if (isPageNumber(p)) return []
    if (p.length <= max) return p ? [p] : []
    const out: string[] = []
    for (const s of p.match(/[^.!?।॥]+[.!?।॥]*["'”’)\]]*\s*/g) ?? [p]) {
      for (let i = 0; i < s.length; i += max) {
        const part = s.slice(i, i + max)
        if (out.length && out.at(-1)!.length + part.length <= max) out[out.length - 1] += part
        else out.push(part)
      }
    }
    return out.map((x) => x.trim()).filter(Boolean)
  })
}

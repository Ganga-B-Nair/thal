// Credits are limited, so every paid answer is saved and spending is capped.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = () => process.env.THAL_DATA_DIR || (process.env.VERCEL ? '/tmp/thal' : '.data')
const today = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10) // India time

type Ledger = { total: number; days: Record<string, number>; byProduct: Record<string, number>; saved: number }
let ledger: Ledger | undefined
const inFlight = new Map<string, Promise<unknown>>()

function load(): Ledger {
  if (ledger) return ledger
  try {
    ledger = JSON.parse(readFileSync(join(dir(), 'ledger.json'), 'utf8')) as Ledger
  } catch {
    ledger = { total: 0, days: {}, byProduct: {}, saved: 0 }
  }
  return ledger
}

function save(name: string, value: unknown) {
  mkdirSync(join(dir(), 'answers'), { recursive: true })
  writeFileSync(join(dir(), name), JSON.stringify(value))
}

export class BudgetError extends Error {}

export function limits() {
  return {
    daily: Number(process.env.THAL_DAILY_RUPEES) || 60,
    total: Number(process.env.THAL_TOTAL_RUPEES) || 900,
  }
}

export function checkBudget() {
  const l = load()
  const { daily, total } = limits()
  if (l.total >= total) throw new BudgetError('total')
  if ((l.days[today()] ?? 0) >= daily) throw new BudgetError('daily')
}

export function charge(product: string, rupees: number) {
  const l = load()
  l.total += rupees
  l.days[today()] = (l.days[today()] ?? 0) + rupees
  l.byProduct[product] = (l.byProduct[product] ?? 0) + rupees
  save('ledger.json', l)
}

export function spending() {
  const l = load()
  return { today: l.days[today()] ?? 0, total: l.total, byProduct: l.byProduct, answersReused: l.saved, limits: limits() }
}

/** Return the saved answer for this exact input, or pay for it once and save it. */
export async function once<T>(kind: string, input: unknown, pay: () => Promise<T>): Promise<T> {
  const id = createHash('sha256').update(kind + JSON.stringify(input)).digest('hex').slice(0, 32)
  const file = join(dir(), 'answers', `${kind}-${id}.json`)
  if (existsSync(file)) {
    load().saved++
    return JSON.parse(readFileSync(file, 'utf8')) as T
  }
  const running = inFlight.get(file)
  if (running) return running as Promise<T>
  checkBudget()
  const p = pay().then((value) => {
    save(join('answers', `${kind}-${id}.json`), value)
    return value
  })
  inFlight.set(file, p)
  try {
    return await p
  } finally {
    inFlight.delete(file)
  }
}

export function resetForTests() {
  ledger = undefined
}

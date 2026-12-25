import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { Router, useLocation } from 'wouter'
import { useHashLocation } from 'wouter/use-hash-location'
import { db } from './lib/db'
import { isAndroid, Nudge, startNudge } from './lib/nudge'
import { Icon, type IconName } from './ui/bits'
import { Paper } from './screens/Paper'
import { Quiz } from './screens/Quiz'
import { Reader } from './screens/Reader'
import { AddBook, Shelf } from './screens/Shelf'
import { Today } from './screens/Today'
import { Words } from './screens/Words'
import { Year } from './screens/Year'
import { You } from './screens/You'

const TABS: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Today', icon: 'today' },
  { to: '/shelf', label: 'Shelf', icon: 'shelf' },
  { to: '/words', label: 'Words', icon: 'words' },
  { to: '/year', label: 'Year', icon: 'year' },
  { to: '/you', label: 'You', icon: 'you' },
]

function Pages() {
  const [path, go] = useLocation()
  const [adding, setAdding] = useState(false)
  const data = useLiveQuery(async () => {
    const [profile, books, words, progress, chapters] = await Promise.all([
      db.profile.get(1),
      db.books.orderBy('openedAt').reverse().toArray(),
      db.words.orderBy('addedAt').reverse().toArray(),
      db.progress.toArray(),
      db.chapters.orderBy('number').toArray(),
    ])
    return { profile, books, words, progress, chapters }
  })
  const current = data?.books.find((b) => !b.finishedAt) ?? data?.books[0]
  useEffect(() => {
    // Keep the nudge showing the right book and page as reading goes on.
    if (isAndroid && current) void Nudge.status().then((s) => (s.running ? startNudge(current) : undefined)).catch(console.error)
  }, [current?.id, current?.read, current?.private])
  if (!data) return null
  const { profile, books, words, progress, chapters } = data
  if (!profile) return <Quiz />

  const [, root, id] = path.split('/')
  const open = (n: number) => {
    void db.books.update(n, { openedAt: Date.now() })
    go(`/read/${n}`)
  }
  if (root === 'read') {
    const book = books.find((b) => b.id === Number(id))
    if (book) {
      const Screen = book.kind === 'pdf' ? Reader : Paper
      return <Screen key={book.id} book={book} profile={profile} onLeave={() => go('/')} />
    }
  }
  const tab = TABS.some((t) => t.to === `/${root}`) ? `/${root}` : '/'
  return (
    <div className="app">
      <nav aria-label="Main">
        <span className="brand" lang="ml" aria-label="Thal">താൾ</span>
        {TABS.map((t) => <a key={t.to} href={`#${t.to}`} aria-current={tab === t.to ? 'page' : undefined}><Icon name={t.icon} />{t.label}</a>)}
      </nav>
      {tab === '/' && <Today {...{ profile, books, words, progress, chapters, go }} onOpen={open} onAdd={() => setAdding(true)} />}
      {tab === '/shelf' && <Shelf books={books} onOpen={open} onAdd={() => setAdding(true)} />}
      {tab === '/words' && <Words words={words} books={books} open={id ? Number(id) : undefined} go={go} />}
      {tab === '/year' && <Year {...{ profile, books, words, progress, chapters }} />}
      {tab === '/you' && <You profile={profile} book={current} />}
      {adding && <AddBook onClose={() => setAdding(false)} onAdded={(n) => { setAdding(false); go(`/read/${n}`) }} />}
    </div>
  )
}
export const App = () => <Router hook={useHashLocation}><Pages /></Router>

import { useState } from 'react'
import { LANGUAGES, type Lang } from '../../server/languages'
import { db, type Look, type Profile } from '../lib/db'
import { monthlyPages, sizeLabel, thicknessOf } from '../lib/plan'
import { DAYS, GENRES, MINUTES, OFTEN, STOPS } from '../quiz'
import { Choice, Edge } from '../ui/bits'
import { LookEditor } from '../ui/LookEditor'

const langs = Object.entries(LANGUAGES).map(([value, l]) => ({ value: value as Lang, label: l.own, hint: l.own === l.name ? '' : l.name }))

export function Quiz() {
  const [step, setStep] = useState(0)
  const [name, setName] = useState('')
  const [often, setOften] = useState<string>()
  const [minutes, setMinutes] = useState<number>()
  const [days, setDays] = useState<number>()
  const [mineTarget, setMineTarget] = useState(60)
  const [lang, setLang] = useState<Lang>()
  const [stops, setStops] = useState<string>()
  const [genre, setGenre] = useState<string>()
  const [look, setLook] = useState<Look>({ skin: 2, face: 0, hair: 1, hairColor: 0, outfit: 0, companion: 1 })

  const monthly = monthlyPages(minutes ?? 15, days ?? 5)
  const year = sizeLabel(thicknessOf({ pages: monthly * 12 }))

  const steps = [
    { q: 'What should the story call you?', ok: name.trim() !== '', body: (
      <input className="big-input" value={name} maxLength={30} onChange={(e) => setName(e.target.value)} aria-label="Your name in the story" placeholder="A name" autoFocus />
    ) },
    { q: 'How often do you read now?', ok: !!often, body: <Choice name="How often" value={often} options={OFTEN} onChange={setOften} /> },
    { q: 'How long could you read on a normal day?', ok: !!minutes && !!days, body: (
      <><Choice name="Minutes" value={minutes} options={MINUTES} onChange={setMinutes} /><h3>And on how many days a week?</h3><Choice name="Days" value={days} options={DAYS} onChange={setDays} /></>
    ) },
    { q: 'How much of your reading should be for you?', ok: true, body: (
      <div className="balance-pick">
        <Edge fraction={mineTarget / 100} shelf="mine" height={44} marks={false} />
        <input type="range" min={10} max={90} step={10} value={mineTarget} onChange={(e) => setMineTarget(+e.target.value)} aria-label="Percent of reading for yourself" />
        <p><b>{mineTarget}%</b> for yourself, <b>{100 - mineTarget}%</b> for work</p>
      </div>
    ) },
    { q: 'Which language do you think in?', ok: !!lang, body: <Choice name="Language" value={lang} options={langs} onChange={setLang} /> },
    { q: 'What usually stops you reading?', ok: !!stops, body: <Choice name="What stops you" value={stops} options={STOPS} onChange={setStops} /> },
    { q: 'What kind of story should your year become?', ok: !!genre, body: <Choice name="Genre" value={genre} options={GENRES} onChange={setGenre} /> },
    { q: `Who is ${name.trim() || 'the hero'}?`, ok: true, body: <LookEditor look={look} onChange={setLook} /> },
    { q: 'Your year, before it begins', ok: true, body: (
      <div className="promise">
        <p className="measure"><b>{year.value}</b> {year.unit}</p>
        <p>That is how thick your reading could be by next {new Date().toLocaleDateString('en-IN', { month: 'long' })}: about {monthly} pages a month, one chapter of your own story at a time.</p>
        <p className="soft">It is a guess until Thal has seen your real pace. Then the plan adjusts to you.</p>
      </div>
    ) },
  ]
  const now = steps[step]!
  const last = step === steps.length - 1
  const next = async () => {
    if (!last) return setStep(step + 1)
    const p: Profile = {
      id: 1, name: name.trim(), often: often!, minutes: minutes!, days: days!, mineTarget, lang: lang!, stops: stops!, genre: genre!, look,
      startedAt: Date.now(), monthly, nextChapterAt: monthly,
    }
    await db.profile.put(p)
  }
  return (
    <main className="quiz">
      <p className="brand" lang="ml">താൾ <span lang="en">Thal</span></p>
      <Edge fraction={step / (steps.length - 1)} shelf="mine" height={14} marks={false} />
      <form onSubmit={(e) => (e.preventDefault(), now.ok && void next())}>
        <h1>{now.q}</h1>
        {now.body}
        <footer>
          {step > 0 && <button type="button" className="quiet" onClick={() => setStep(step - 1)}>Back</button>}
          <button className="primary" disabled={!now.ok}>{last ? 'Open the book' : 'Next'}</button>
        </footer>
      </form>
    </main>
  )
}

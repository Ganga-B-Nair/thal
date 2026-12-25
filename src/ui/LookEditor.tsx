import type { Look } from '../lib/db'
import { Character, COMPANIONS, FACES, HAIR_COLORS, HAIRS, OUTFITS, SKINS } from './Character'

export function LookEditor({ look, onChange }: { look: Look; onChange: (l: Look) => void }) {
  const row = (key: keyof Look, label: string, names: string[]) => (
    <label className="look-row"><span>{label}</span>
      <select value={look[key]} onChange={(e) => onChange({ ...look, [key]: +e.target.value })}>{names.map((n, i) => <option key={n} value={i}>{n}</option>)}</select>
    </label>
  )
  const dots = (key: keyof Look, label: string, colors: string[]) => (
    <div className="look-row" role="radiogroup" aria-label={label}><span>{label}</span>
      <div className="dots">{colors.map((c, i) => (
        <button key={c} type="button" role="radio" aria-checked={look[key] === i} aria-label={`${label} ${i + 1}`} style={{ background: c }} onClick={() => onChange({ ...look, [key]: i })} />
      ))}</div>
    </div>
  )
  return (
    <div className="look">
      <div className="portrait"><Character look={look} label="Your character" size={230} /></div>
      <div>
        {dots('skin', 'Skin', SKINS)}
        {row('face', 'Face', FACES)}
        {row('hair', 'Hair', HAIRS)}
        {look.hair !== 5 && dots('hairColor', 'Hair colour', HAIR_COLORS)}
        {row('outfit', 'Clothes', OUTFITS)}
        {row('companion', 'Companion', COMPANIONS)}
      </div>
    </div>
  )
}

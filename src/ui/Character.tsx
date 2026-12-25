import type { Look } from '../lib/db'

export const SKINS = ['#5b3a29', '#8a5a3c', '#b07a52', '#d29d72', '#efc9a4']
export const HAIR_COLORS = ['#17110f', '#3b2418', '#7a3b1d', '#8d9691', '#c4244e']
export const FACES = ['Calm', 'Bright', 'Curious', 'Stern', 'Dreamy']
export const HAIRS = ['Short', 'Long', 'Curls', 'Bun', 'Shaved', 'Scarf']
export const OUTFITS = ['Mundu and shawl', 'Traveller’s coat', 'Captain’s jacket', 'Scholar’s robe', 'Star suit']
export const COMPANIONS = ['None', 'Kingfisher', 'Cat', 'Small elephant', 'Lantern']

const INK = '#14241d'

function Eyes({ face }: { face: number }) {
  const line = { fill: 'none', stroke: INK, strokeWidth: 3.2, strokeLinecap: 'round' as const }
  if (face === 4) return <g {...line}><path d="M81 101q7 5 14 0M105 101q7 5 14 0" /></g>
  return (
    <g>
      <circle cx="88" cy="101" r={face === 2 ? 4.6 : 3.6} fill={INK} />
      <circle cx="112" cy="101" r={face === 2 ? 4.6 : 3.6} fill={INK} />
      <g {...line}>
        {face === 0 && <path d="M81 91q7-3 13 0M106 91q6-3 13 0" />}
        {face === 1 && <path d="M80 90q7-6 14-2M106 88q7-4 14 2" />}
        {face === 2 && <path d="M80 92q7-3 14 0M106 85q7-5 14 1" />}
        {face === 3 && <path d="M80 88l14 5M120 88l-14 5" />}
      </g>
    </g>
  )
}
const MOUTHS = ['M91 121q9 4 18 0', 'M88 119q12 12 24 0', 'M94 121q6-3 12 1', 'M90 122h20', 'M93 121q7 5 14 0']

function Outfit({ n }: { n: number }) {
  switch (n) {
    case 1:
      return <g><path d="M38 220c2-44 24-60 46-64h32c22 4 44 20 46 64z" fill="#6a5a12" /><path d="M84 156l16 30 16-30 12 6-20 58H92l-20-58z" fill="#e9efe9" /><path d="M84 156l-14 8 18 56M116 156l14 8-18 56" fill="none" stroke={INK} strokeWidth="3" /></g>
    case 2:
      return <g><path d="M38 220c2-44 24-60 46-64h32c22 4 44 20 46 64z" fill="#23407c" /><path d="M100 160v60" stroke="#fff" strokeWidth="3" /><path d="M44 184q12-16 28-18M156 184q-12-16-28-18" stroke="#f2a900" strokeWidth="6" fill="none" /><g fill="#f2a900"><circle cx="90" cy="180" r="3.4" /><circle cx="110" cy="180" r="3.4" /><circle cx="90" cy="200" r="3.4" /><circle cx="110" cy="200" r="3.4" /></g></g>
    case 3:
      return <g><path d="M38 220c2-44 24-60 46-64h32c22 4 44 20 46 64z" fill="#8a2a5b" /><path d="M82 157q18 26 36 0l6 5q-24 36-48 0z" fill="#f2a900" /><path d="M66 176l-8 44M134 176l8 44" stroke={INK} strokeOpacity=".35" strokeWidth="3" /></g>
    case 4:
      return <g><path d="M38 220c2-44 24-60 46-64h32c22 4 44 20 46 64z" fill="#dfe8f5" /><ellipse cx="100" cy="158" rx="30" ry="9" fill="#8fa5c8" /><rect x="82" y="182" width="36" height="22" rx="4" fill="#0e7c86" /><circle cx="92" cy="193" r="4" fill="#f2a900" /><path d="M102 189h10M102 196h7" stroke="#fff" strokeWidth="2.5" /></g>
    default:
      return <g><path d="M38 220c2-44 24-60 46-64h32c22 4 44 20 46 64z" fill="#f7f8f3" /><path d="M116 156c22 4 44 20 46 64h-34q2-40-40-62z" fill="#1f6b4a" /><path d="M88 158q42 22 40 62" fill="none" stroke="#f2a900" strokeWidth="5" /></g>
  }
}

function HairBack({ n, c }: { n: number; c: string }) {
  if (n === 1) return <path d="M58 96c-4-46 20-62 42-62s46 16 42 62c-1 22 4 44 8 60H50c4-16 9-38 8-60z" fill={c} />
  if (n === 2) return <g fill={c}>{[[66, 74], [60, 96], [66, 116], [134, 74], [140, 96], [134, 116], [80, 54], [100, 47], [120, 54]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="17" />)}</g>
  if (n === 3) return <circle cx="100" cy="36" r="17" fill={c} />
  if (n === 5) return <path d="M56 100c-4-48 20-64 44-64s48 16 44 64c-1 26-6 44-14 60H70c-8-16-13-34-14-60z" fill={c} />
  return null
}
function HairFront({ n, c }: { n: number; c: string }) {
  switch (n) {
    case 0:
      return <path d="M66 92c-4-36 14-50 36-50 24 0 37 16 32 50-3-12-8-19-14-22-14 5-32 5-42-2-6 5-10 12-12 24z" fill={c} />
    case 1:
      return <path d="M65 100c-3-40 13-56 35-56s38 16 35 56c-4-20-14-32-31-40-6 14-26 20-39 40z" fill={c} />
    case 2:
      return <g fill={c}><circle cx="80" cy="64" r="14" /><circle cx="100" cy="59" r="15" /><circle cx="120" cy="64" r="14" /></g>
    case 3:
      return <path d="M66 92c-4-34 12-48 34-48s38 14 34 48c-6-18-18-26-34-26s-28 8-34 26z" fill={c} />
    case 4:
      return <path d="M67 84c0-28 14-40 33-40s33 12 33 40c-6-14-18-20-33-20s-27 6-33 20z" fill={c} fillOpacity=".55" />
    default:
      return <path d="M64 104c-4-44 14-62 36-62s40 18 36 62c-4-24-16-38-36-38s-32 14-36 38z" fill={c} />
  }
}

function Companion({ n }: { n: number }) {
  if (n === 1) return <g transform="translate(138 118)"><path d="M6 40C0 22 8 8 22 8c12 0 16 10 12 22-3 9-12 14-28 10z" fill="#0e7c86" /><path d="M14 36c0-10 8-16 19-12-2 9-9 14-19 12z" fill="#f08a24" /><path d="M32 14l20-3-18 9z" fill={INK} /><circle cx="27" cy="16" r="2.6" fill="#fff" /><path d="M8 40l-8 14 14-9z" fill="#23407c" /></g>
  if (n === 2) return <g transform="translate(136 150)"><path d="M8 70c-4-30 2-42 20-42s26 14 22 42z" fill="#3a3f3c" /><path d="M10 26L8 4l13 9h12L46 4l-1 22c0 12-8 18-18 18S10 38 10 26z" fill="#3a3f3c" /><g fill="#f2a900"><circle cx="21" cy="25" r="3.4" /><circle cx="35" cy="25" r="3.4" /></g><path d="M25 33h6l-3 3z" fill="#e59aa8" /></g>
  if (n === 3) return <g transform="translate(128 146)"><path d="M10 74c-2-32 6-46 28-46s28 16 26 46z" fill="#7f8f97" /><ellipse cx="14" cy="34" rx="14" ry="17" fill="#6c7c84" /><circle cx="36" cy="32" r="20" fill="#8c9ca4" /><path d="M40 40q2 26 16 24" fill="none" stroke="#8c9ca4" strokeWidth="10" strokeLinecap="round" /><circle cx="42" cy="28" r="2.8" fill={INK} /><path d="M24 14q12-6 24 0l-4 8H28z" fill="#f2a900" /></g>
  if (n === 4) return <g transform="translate(146 132)"><path d="M18 0v12" stroke={INK} strokeWidth="3" /><circle cx="18" cy="34" r="25" fill="#f2a900" fillOpacity=".28" /><path d="M6 14h24l4 34H2z" fill="#f2a900" /><path d="M6 14h24M2 48h32" stroke={INK} strokeWidth="4" strokeLinecap="round" /><path d="M18 24q7 9 0 16-7-7 0-16z" fill="#fff" /></g>
  return null
}

export function Character({ look, label, size = 200 }: { look: Look; label?: string; size?: number }) {
  const skin = SKINS[look.skin] ?? SKINS[2]!
  const hair = look.hair === 5 ? '#f2a900' : (HAIR_COLORS[look.hairColor] ?? HAIR_COLORS[0]!)
  return (
    <svg viewBox="0 0 200 220" width={size} height={size * 1.1} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <HairBack n={look.hair} c={hair} />
      <path d="M88 134h24v24q-12 14-24 0z" fill={skin} />
      <path d="M88 138q12 12 24 0v8q-12 10-24 0z" fill={INK} fillOpacity=".18" />
      <Outfit n={look.outfit} />
      <path d="M67 92c0-28 14-42 33-42s33 14 33 42c0 30-15 50-33 50S67 122 67 92z" fill={skin} />
      {look.hair !== 1 && look.hair !== 5 && <g fill={skin}><circle cx="66" cy="102" r="7" /><circle cx="134" cy="102" r="7" /></g>}
      <Eyes face={look.face} />
      <path d="M100 102q-4 9 1 10" fill="none" stroke={INK} strokeOpacity=".5" strokeWidth="2.6" strokeLinecap="round" />
      <path d={MOUTHS[look.face] ?? MOUTHS[0]} fill="none" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
      <HairFront n={look.hair} c={hair} />
      <Companion n={look.companion} />
    </svg>
  )
}

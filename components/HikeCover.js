// A hike's cover: its first uploaded photo, or a mountain illustration coloured from the hike's name.
const PALETTES = [
  ['#0f766e', '#5eead4', '#134e4a'],
  ['#9a3412', '#fdba74', '#431407'],
  ['#1e3a8a', '#93c5fd', '#172554'],
  ['#6d28d9', '#c4b5fd', '#2e1065'],
  ['#065f46', '#fcd34d', '#022c22'],
  ['#9f1239', '#fda4af', '#4c0519'],
]

function hash(text = '') {
  let h = 0
  for (const c of text) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return h
}

export default function HikeCover({ hike, className = '' }) {
  const photo = hike?.photos?.[0]?.url
  if (photo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- uploads come from the backend through a rewrite
      <img src={photo} alt="" className={`h-full w-full object-cover ${className}`} />
    )
  }

  const h = hash(hike?.name || hike?._id)
  const [sky, glow, ground] = PALETTES[h % PALETTES.length]
  const id = `g${h}`
  const shift = (h % 7) * 20

  return (
    <svg viewBox="0 0 400 220" preserveAspectRatio="xMidYMid slice" className={`h-full w-full ${className}`} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky} />
          <stop offset="1" stopColor={glow} />
        </linearGradient>
      </defs>
      <rect width="400" height="220" fill={`url(#${id})`} />
      <circle cx={280 - shift} cy="70" r="26" fill="#fff" opacity="0.35" />
      <path d={`M0 170 L${70 + shift} 80 L${140 + shift} 140 L${210 + shift} 60 L${300 + shift} 150 L400 100 L400 220 L0 220 Z`} fill={ground} opacity="0.45" />
      <path d={`M0 200 L${60 + shift / 2} 130 L130 185 L${220 - shift / 2} 115 L320 190 L400 150 L400 220 L0 220 Z`} fill={ground} opacity="0.85" />
    </svg>
  )
}

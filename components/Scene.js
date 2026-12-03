'use client'

import { useEffect, useRef } from 'react'

// A 3D mountain scene fixed behind the whole home page.
//
// - The layers sit at different depths (translateZ) inside a perspective box, so moving the
//   "camera" with the pointer gives true depth parallax.
// - Scroll progress runs from the top of the page to the very bottom: the camera sinks into the
//   valley (near layers rise faster than far ones) and the moon (the sun in light mode) arcs down
//   across the sky.
// - The moon lights the slopes nearest to it, plus a halo over the scene and a sheen on the glass
//   panels (--lx / --ly), so the dark areas pick up light as it passes.
// Colours come from CSS variables in globals.css, so the scene follows the light/dark theme.

const W = 2000 // viewBox width; layers are 140% of the viewport wide so tilting never shows an edge
const H = 900
const PERSPECTIVE = 1000

function rng(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
}

// A jagged ridge with rocky shoulders on each peak, filled down to the bottom.
function ridge(seed, base, amp, peaks) {
  const r = rng(seed)
  const step = W / peaks
  let d = `M0 ${H} L0 ${base - amp * 0.2}`
  for (let i = 0; i < peaks; i++) {
    const x0 = i * step
    const top = base - amp * (0.45 + r() * 0.55)
    const px = x0 + step * (0.35 + r() * 0.3)
    const valley = base - amp * (0.05 + r() * 0.25)
    const jitter = () => (r() - 0.5) * amp * 0.12
    d += ` L${x0 + (px - x0) * 0.45} ${(valley + top) / 2 + amp * 0.18 + jitter()}`
    d += ` L${x0 + (px - x0) * 0.75} ${top + amp * 0.12 + jitter()}`
    d += ` L${px} ${top}`
    d += ` L${px + (x0 + step - px) * 0.3} ${top + amp * 0.22 + jitter()}`
    d += ` L${px + (x0 + step - px) * 0.65} ${(valley + top) / 2 + amp * 0.1 + jitter()}`
    d += ` L${x0 + step} ${valley}`
  }
  return `${d} L${W} ${H} Z`
}

// A row of pine trees standing on y = base, with `ground` units of solid ground under their feet.
function pines(seed, base, count, minH, maxH, ground = 2) {
  const r = rng(seed)
  let d = ''
  for (let i = 0; i < count; i++) {
    const x = (i / count) * (W + 60) - 30 + r() * 30
    const h = minH + r() * (maxH - minH)
    const w = h * 0.34
    // two tiers per tree, so it reads as a pine and not a triangle
    d += `M${x} ${base} L${x + w / 2} ${base - h} L${x + w} ${base} Z `
    d += `M${x - w * 0.12} ${base - h * 0.32} L${x + w / 2} ${base - h * 0.78} L${x + w * 1.12} ${base - h * 0.32} Z `
  }
  return `${d} M0 ${base - ground} H${W} V${H} H0 Z`
}

// back to front. z = depth, rise = how far it climbs (share of viewport height) over the whole page,
// start = how far below its resting place it begins (the foreground trees enter from below)
const LAYERS = [
  { d: ridge(7, 520, 270, 8), color: 'var(--ridge-1)', z: -900, rise: 0.05, light: 0.55, fog: true },
  { d: ridge(19, 610, 250, 10), color: 'var(--ridge-2)', z: -600, rise: 0.11, light: 0.7, fog: true },
  { d: ridge(42, 700, 220, 12), color: 'var(--ridge-3)', z: -350, rise: 0.19, light: 0.85, fog: true },
  { d: pines(5, 790, 95, 40, 110), color: 'var(--ridge-4)', z: -150, rise: 0.3, light: 1 },
  { d: pines(11, 885, 62, 90, 200), color: 'var(--ridge-5)', z: 80, rise: 0.4, light: 1 },
  { d: pines(23, 900, 26, 300, 470, 140), color: 'var(--ridge-6)', z: 220, rise: 0.8, start: 0.5, light: 0.45 },
]
const scaleFor = (z) => (PERSPECTIVE - z) / PERSPECTIVE // keeps each layer's on-screen size

const STARS = (() => {
  const r = rng(3)
  return Array.from({ length: 90 }, (_, i) => ({
    x: r() * 100, y: r() * 60, s: 0.5 + r() * 1.3, o: 0.35 + r() * 0.6, t: i % 4 === 0 ? 2 + r() * 4 : 0,
  }))
})()

// where the moon is, in viewport pixels, for scroll progress p (0 = top of page, 1 = bottom)
function orbPosition(p, vw, vh) {
  return {
    x: vw * (0.8 - 0.6 * p),
    y: vh * (0.2 + 0.1 * p) - vh * 0.08 * Math.sin(Math.PI * p),
  }
}

const layerTransform = (l, p, vh) => {
  const s = scaleFor(l.z)
  return `translate3d(0, ${(((l.start || 0) - p * l.rise) * vh * s).toFixed(2)}px, ${l.z}px) scale(${s})`
}

export default function Scene({ children }) {
  const root = useRef(null)

  useEffect(() => {
    const el = root.current
    const world = el.querySelector('[data-world]')
    const layers = [...el.querySelectorAll('[data-layer]')]
    const glows = [...el.querySelectorAll('[data-glow]')]
    const orb = el.querySelector('[data-orb]')
    const stars = el.querySelector('[data-stars]')
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    // targets come from events; current values ease towards them each frame
    const target = { p: 0, x: 0, y: 0 }
    const now = { p: 0, x: 0, y: 0 }
    let frame = 0

    const progress = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight
      return max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
    }

    const draw = () => {
      const vw = window.innerWidth
      const vh = window.innerHeight
      const { p, x, y } = now

      // camera: slides with the pointer and tips down a little as you scroll
      world.style.transform =
        `translate3d(${(-x * 40).toFixed(2)}px, ${(-y * 24).toFixed(2)}px, 0) ` +
        `rotateX(${(y * 2 + p * 5).toFixed(3)}deg) rotateY(${(x * 3).toFixed(3)}deg)`
      layers.forEach((layer, i) => { layer.style.transform = layerTransform(LAYERS[i], p, vh) })
      stars.style.transform = `translate3d(${(-x * 6).toFixed(2)}px, ${(-p * 0.04 * vh).toFixed(2)}px, 0)`

      const o = orbPosition(p, vw, vh)
      orb.style.transform = `translate3d(${o.x.toFixed(1)}px, ${o.y.toFixed(1)}px, 0) translate(-50%, -50%)`
      el.style.setProperty('--lx', `${o.x.toFixed(0)}px`)
      el.style.setProperty('--ly', `${o.y.toFixed(0)}px`)
      el.style.setProperty('--fade', Math.max(0, 1 - window.scrollY / (vh * 0.7)).toFixed(3))

      // point each layer's light at the moon, in that layer's own SVG coordinates
      const boxW = vw * 1.4
      const k = Math.max(boxW / W, vh / H)
      const offX = -vw * 0.2 + (boxW - W * k) / 2
      const offY = vh - H * k
      glows.forEach((g, i) => {
        const lift = ((LAYERS[i].start || 0) - p * LAYERS[i].rise) * vh
        g.setAttribute('cx', ((o.x - offX) / k).toFixed(1))
        g.setAttribute('cy', ((o.y - lift - offY) / k).toFixed(1))
      })
    }

    const tick = () => {
      frame = 0
      const ease = still ? 1 : 0.09
      let moving = false
      for (const key of ['p', 'x', 'y']) {
        const diff = target[key] - now[key]
        now[key] = Math.abs(diff) < 0.0005 ? target[key] : now[key] + diff * ease
        if (now[key] !== target[key]) moving = true
      }
      draw()
      if (moving) frame = requestAnimationFrame(tick)
    }
    const kick = () => { if (!frame) frame = requestAnimationFrame(tick) }

    const onScroll = () => { if (!still) { target.p = progress(); kick() } }
    const onPointer = (e) => {
      if (still || e.pointerType === 'touch') return
      target.x = (e.clientX / window.innerWidth) * 2 - 1
      target.y = (e.clientY / window.innerHeight) * 2 - 1
      kick()
    }
    const onLeave = () => { target.x = 0; target.y = 0; kick() }

    target.p = still ? 0 : progress()
    now.p = target.p
    draw()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', kick)
    window.addEventListener('pointermove', onPointer, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', kick)
      window.removeEventListener('pointermove', onPointer)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      cancelAnimationFrame(frame)
    }
  }, [])

  return (
    <div ref={root} style={{ '--fade': 1, '--lx': '80vw', '--ly': '20vh' }}>
      <div
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
        style={{ background: 'linear-gradient(to bottom, var(--sky-top), var(--sky-mid) 45%, var(--sky-low))', perspective: `${PERSPECTIVE}px` }}
        aria-hidden
      >
        {/* stars (night only) */}
        <div data-stars className="absolute inset-0 will-change-transform" style={{ opacity: 'var(--stars)' }}>
          {STARS.map((s, i) => (
            <span key={i} className="absolute rounded-full bg-white"
              style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.s * 2, height: s.s * 2, opacity: s.o, animation: s.t ? `twinkle ${s.t}s ease-in-out infinite` : undefined }} />
          ))}
        </div>

        {/* the moon (sun in light mode) */}
        <div data-orb className="absolute left-0 top-0 size-20 rounded-full will-change-transform sm:size-28"
          style={{
            transform: 'translate(calc(80vw - 50%), calc(20vh - 50%))',
            background: 'radial-gradient(circle at 35% 32%, #ffffff, var(--orb) 55%, color-mix(in oklab, var(--orb), #8a8577 25%))',
            boxShadow: '0 0 50px 12px var(--orb-glow), 0 0 180px 70px var(--halo)',
          }}>
          {/* craters, night only */}
          <span className="absolute left-[22%] top-[48%] size-[22%] rounded-full bg-[rgba(60,58,50,0.12)] opacity-0 dark:opacity-100" />
          <span className="absolute left-[55%] top-[26%] size-[14%] rounded-full bg-[rgba(60,58,50,0.12)] opacity-0 dark:opacity-100" />
          <span className="absolute left-[60%] top-[62%] size-[10%] rounded-full bg-[rgba(60,58,50,0.12)] opacity-0 dark:opacity-100" />
        </div>

        {/* mountains in 3D, back to front */}
        <div data-world className="absolute inset-0 will-change-transform" style={{ transformStyle: 'preserve-3d' }}>
          {LAYERS.map((l, i) => (
            <div key={i} data-layer className="absolute inset-y-0 left-[-20%] w-[140%] will-change-transform"
              style={{ transform: layerTransform(l, 0, 0) }}>
              <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full">
                <defs>
                  <radialGradient id={`glow${i}`} data-glow gradientUnits="userSpaceOnUse" cx={W * 0.8} cy={H * 0.2} r="950">
                    <stop offset="0" style={{ stopColor: 'var(--light)', stopOpacity: `calc(var(--light-strength) * ${l.light})` }} />
                    <stop offset="0.4" style={{ stopColor: 'var(--light)', stopOpacity: `calc(var(--light-strength) * ${l.light * 0.35})` }} />
                    <stop offset="1" style={{ stopColor: 'var(--light)', stopOpacity: 0 }} />
                  </radialGradient>
                  {l.fog && (
                    <linearGradient id={`fog${i}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0.3" style={{ stopColor: 'var(--fog)', stopOpacity: 0 }} />
                      <stop offset="0.85" style={{ stopColor: 'var(--fog)', stopOpacity: 0.45 }} />
                    </linearGradient>
                  )}
                </defs>
                <path d={l.d} style={{ fill: l.color, transition: 'fill 0.4s' }} />
                <path d={l.d} fill={`url(#glow${i})`} />
                {l.fog && <path d={l.d} fill={`url(#fog${i})`} />}
              </svg>
              {/* ground below the layer, shown as it rises */}
              <div className="absolute left-0 top-full h-[120vh] w-full" style={{ background: l.color }} />
            </div>
          ))}
        </div>

        {/* light spilling from the moon over everything */}
        <div className="absolute inset-0 mix-blend-screen"
          style={{ background: 'radial-gradient(circle at var(--lx) var(--ly), var(--halo), transparent 45vmax)' }} />
      </div>

      {children}
    </div>
  )
}

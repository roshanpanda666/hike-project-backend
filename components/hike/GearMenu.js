'use client'

import { useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { recommendGear, shopLinks } from '@/lib/gear'
import { LuBackpack, LuX, LuExternalLink, LuMountainSnow, LuCalendar, LuGauge, LuRotateCcw } from 'react-icons/lu'

const KIND_LABELS = {
  snow: 'Snow', ice: 'Ice', 'high-altitude': 'High altitude', cold: 'Cold', rocky: 'Rocky', forest: 'Forest',
  meadow: 'Meadow', water: 'Water crossings', mud: 'Mud', rain: 'Rain', leeches: 'Leeches', desert: 'Desert', heat: 'Heat',
}
const SEASON_LABELS = { winter: 'Winter', summer: 'Summer', monsoon: 'Monsoon', 'post-monsoon': 'Post-monsoon' }
const PRIORITY_STYLES = {
  essential: 'bg-red-50 text-red-700',
  recommended: 'bg-brand-50 text-brand-800',
  optional: 'bg-stone-100 text-stone-600',
}

// ---- localStorage helpers: storage can throw (private mode, blocked cookies), so every call is guarded ----
const PACKED_EVENT = 'trailkin:gear-packed'
const packedKey = (id) => `trailkin:gear:packed:${id}`
const seenKey = (id) => `trailkin:gear:seen:${id}`

function readStorage(key) {
  try { return localStorage.getItem(key) } catch { return null }
}
function writeStorage(key, value) {
  try { localStorage.setItem(key, value) } catch {}
}

// Same-tab writes fire our own event; other tabs fire 'storage'.
function subscribePacked(cb) {
  window.addEventListener('storage', cb)
  window.addEventListener(PACKED_EVENT, cb)
  return () => {
    window.removeEventListener('storage', cb)
    window.removeEventListener(PACKED_EVENT, cb)
  }
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'

export default function GearMenu({ hike }) {
  const id = String(hike?._id || 'unknown')
  const { profile, groups } = useMemo(() => recommendGear(hike), [hike])
  const allIds = useMemo(() => groups.flatMap((g) => g.items.map((i) => i.id)), [groups])

  const [open, setOpen] = useState(false)
  const buttonRef = useRef(null)
  const dialogRef = useRef(null)
  const titleId = useId()

  // The server snapshot is null, so the first client render matches the server HTML.
  const packedRaw = useSyncExternalStore(subscribePacked, () => readStorage(packedKey(id)), () => null)
  const packed = useMemo(() => {
    try { return new Set(JSON.parse(packedRaw || '[]')) } catch { return new Set() }
  }, [packedRaw])
  const packedCount = allIds.filter((i) => packed.has(i)).length

  const setPacked = (next) => {
    writeStorage(packedKey(id), JSON.stringify([...next]))
    window.dispatchEvent(new Event(PACKED_EVENT))
  }
  const toggle = (itemId) => {
    const next = new Set(packed)
    if (next.has(itemId)) next.delete(itemId)
    else next.add(itemId)
    setPacked(next)
  }

  // Auto-open on the first visit to this trail. Done after mount (never during render) to avoid a
  // hydration mismatch; the 'seen' flag is written in the timer so a Strict Mode re-run still opens it.
  useEffect(() => {
    if (readStorage(seenKey(id))) return
    const t = setTimeout(() => {
      writeStorage(seenKey(id), '1')
      setOpen(true)
    }, 700)
    return () => clearTimeout(t)
  }, [id])

  const close = useCallback(() => {
    setOpen(false)
    buttonRef.current?.focus()
  }, [])

  // While open: lock body scroll, move focus in, close on Escape, keep Tab inside the dialog.
  useEffect(() => {
    if (!open) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialogRef.current?.focus()

    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        close()
        return
      }
      if (e.key !== 'Tab' || !dialogRef.current) return
      const nodes = [...dialogRef.current.querySelectorAll(FOCUSABLE)]
      if (!nodes.length) return
      const first = nodes[0]
      const last = nodes.at(-1)
      if (e.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
    }
  }, [open, close])

  const chips = [
    ...profile.kinds.map((k) => ({ key: k, icon: LuMountainSnow, label: KIND_LABELS[k] || k })),
    profile.days > 1 ? { key: 'days', icon: LuCalendar, label: `${profile.days} days` } : profile.multiDay ? { key: 'days', icon: LuCalendar, label: 'Multi-day' } : null,
    profile.season ? { key: 'season', icon: LuCalendar, label: SEASON_LABELS[profile.season] } : null,
    { key: 'difficulty', icon: LuGauge, label: profile.difficulty.charAt(0).toUpperCase() + profile.difficulty.slice(1) },
  ].filter(Boolean)

  const pct = allIds.length ? Math.round((packedCount / allIds.length) * 100) : 0

  return (
    <>
      <button ref={buttonRef} type="button" onClick={() => setOpen(true)} className="btn-secondary" aria-haspopup="dialog" aria-expanded={open}>
        <LuBackpack className="size-4" /> Gear you need
      </button>

      {open && createPortal(
        <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-6">
          {/* backdrop: a click outside the panel closes it */}
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={close} aria-hidden="true" />

          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            className="animate-rise relative flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-stone-200/80 bg-surface text-ink shadow-2xl outline-none sm:max-h-[85vh] sm:max-w-2xl sm:rounded-3xl"
          >
            {/* header stays put while the list scrolls */}
            <div className="border-b border-stone-200/80 px-5 pb-4 pt-3 sm:px-6 sm:pt-5">
              <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-stone-300 sm:hidden" aria-hidden="true" />
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="eyebrow">Gear check</p>
                  <h2 id={titleId} className="mt-1 text-xl font-semibold tracking-tight">Gear you need</h2>
                  <p className="mt-1 text-sm text-stone-500">{profile.summary}</p>
                </div>
                <button type="button" onClick={close} className="btn-ghost -mr-2 p-2" aria-label="Close gear list">
                  <LuX className="size-5" />
                </button>
              </div>
              <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Trail profile">
                {chips.map(({ key, icon: Icon, label }) => (
                  <li key={key} className="chip"><Icon className="size-3.5" aria-hidden="true" /> {label}</li>
                ))}
              </ul>
              <div className="mt-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium" aria-live="polite">{packedCount} of {allIds.length} packed</span>
                  {packedCount > 0 && (
                    <button type="button"
                      onClick={(e) => {
                        // the button disappears once nothing is packed: keep focus inside the dialog
                        e.currentTarget.closest('[role="dialog"]')?.querySelector('input[type="checkbox"]')?.focus()
                        setPacked(new Set())
                      }} className="inline-flex items-center gap-1 text-xs font-medium text-stone-500 hover:text-ink">
                      <LuRotateCcw className="size-3.5" /> Reset
                    </button>
                  )}
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-stone-100" role="progressbar" aria-label="Packing progress" aria-valuemin={0} aria-valuemax={allIds.length} aria-valuenow={packedCount}>
                  <div className="h-full rounded-full bg-brand-600 transition-[width] duration-300" style={{ width: `${pct}%` }} />
                </div>
              </div>
            </div>

            <div className="overflow-y-auto overscroll-contain px-5 py-4 sm:px-6">
              {groups.map((group) => (
                <section key={group.title} className="mb-6 last:mb-2">
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-stone-400">{group.title}</h3>
                  <ul className="space-y-2">
                    {group.items.map((item) => {
                      const links = shopLinks(item.query)
                      const done = packed.has(item.id)
                      const boxId = `${titleId}-${item.id}`
                      return (
                        <li key={item.id} className={`rounded-2xl p-3 transition ${done ? 'bg-brand-50/60' : 'bg-stone-50'}`}>
                          <div className="flex items-start gap-3">
                            <input
                              id={boxId}
                              type="checkbox"
                              checked={done}
                              onChange={() => toggle(item.id)}
                              className="mt-1 size-4 shrink-0 cursor-pointer accent-brand-600"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                <label htmlFor={boxId} className={`cursor-pointer text-sm font-medium ${done ? 'text-stone-500 line-through' : ''}`}>{item.name}</label>
                                <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${PRIORITY_STYLES[item.priority]}`}>{item.priority}</span>
                              </div>
                              <p className="mt-0.5 text-xs text-stone-500">{item.why}</p>
                            </div>
                          </div>
                          <div className="mt-2 flex gap-2 pl-7">
                            <a href={links.amazon} target="_blank" rel="noopener noreferrer" aria-label={`Search ${item.name} on Amazon (opens in a new tab)`}
                              className="btn-secondary px-3 py-1 text-xs">
                              Amazon <LuExternalLink className="size-3" aria-hidden="true" />
                            </a>
                            <a href={links.flipkart} target="_blank" rel="noopener noreferrer" aria-label={`Search ${item.name} on Flipkart (opens in a new tab)`}
                              className="btn-secondary px-3 py-1 text-xs">
                              Flipkart <LuExternalLink className="size-3" aria-hidden="true" />
                            </a>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                </section>
              ))}
              <p className="pb-2 text-xs text-stone-400">Suggestions are based on the trail details. Check with your instructor before you buy.</p>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}

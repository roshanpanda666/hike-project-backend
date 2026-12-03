'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { LuDownload, LuShare, LuSquarePlus, LuX } from 'react-icons/lu'

// Install state lives outside React: beforeinstallprompt can fire before this component
// mounts, and useSyncExternalStore lets the server (and hydration) render nothing.
let deferredPrompt = null
let installed = false
const listeners = new Set()
const emit = () => listeners.forEach((fn) => fn())

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault() // keep the event so our button can show the prompt later
    deferredPrompt = e
    emit()
  })
  window.addEventListener('appinstalled', () => {
    installed = true
    deferredPrompt = null
    emit()
  })
}

const STANDALONE = '(display-mode: standalone)'

function subscribe(fn) {
  listeners.add(fn)
  const mq = window.matchMedia(STANDALONE)
  mq.addEventListener('change', fn)
  return () => {
    listeners.delete(fn)
    mq.removeEventListener('change', fn)
  }
}

// iPadOS reports itself as a Mac, so also check for touch
function isIOS() {
  const ua = navigator.userAgent
  return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
}

function getSnapshot() {
  if (installed || window.matchMedia(STANDALONE).matches || navigator.standalone) return 'installed'
  if (deferredPrompt) return 'prompt'
  if (isIOS()) return 'ios' // Safari has no beforeinstallprompt: explain the Share menu instead
  return 'none'
}

const getServerSnapshot = () => 'none'

const BUTTON = 'flex items-center gap-1.5 rounded-full px-2 py-1.5 text-stone-600 transition hover:bg-stone-900/5 hover:text-ink sm:px-3'

export default function InstallButton() {
  const mode = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
  const [open, setOpen] = useState(false)
  const boxRef = useRef(null)

  // close the iOS help on an outside click or Escape
  useEffect(() => {
    if (!open) return
    const onDown = (e) => { if (!boxRef.current?.contains(e.target)) setOpen(false) }
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (mode === 'installed' || mode === 'none') return null

  const label = (
    <>
      <LuDownload className="size-4" aria-hidden="true" />
      <span className="hidden sm:inline">Install app</span>
    </>
  )

  if (mode === 'prompt') {
    const install = async () => {
      const prompt = deferredPrompt
      if (!prompt) return
      prompt.prompt()
      await prompt.userChoice.catch(() => null)
      // a prompt event can only be used once; Chrome fires a new one if the user declined
      deferredPrompt = null
      emit()
    }
    return (
      <button type="button" onClick={install} className={BUTTON} title="Install Trailkin" aria-label="Install app">
        {label}
      </button>
    )
  }

  return (
    <div ref={boxRef} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} className={BUTTON} title="Install Trailkin"
        aria-label="Install app" aria-expanded={open} aria-haspopup="dialog">
        {label}
      </button>
      {open && (
        <div role="dialog" aria-label="Install Trailkin"
          className="absolute right-0 top-full z-50 mt-2 w-64 whitespace-normal rounded-2xl border border-stone-200/80 bg-surface p-4 text-left text-sm shadow-lg">
          <div className="mb-2 flex items-start justify-between gap-2">
            <p className="font-semibold text-ink">Add Trailkin to your Home Screen</p>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close"
              className="-m-1 rounded-full p-1 text-stone-400 transition hover:bg-stone-900/5 hover:text-ink">
              <LuX className="size-4" />
            </button>
          </div>
          <ol className="space-y-2 text-stone-600">
            <li className="flex items-center gap-2">
              <LuShare className="size-4 shrink-0 text-brand-700" aria-hidden="true" />
              <span>Tap <strong className="font-semibold text-ink">Share</strong> in the browser bar</span>
            </li>
            <li className="flex items-center gap-2">
              <LuSquarePlus className="size-4 shrink-0 text-brand-700" aria-hidden="true" />
              <span>Then <strong className="font-semibold text-ink">Add to Home Screen</strong></span>
            </li>
          </ol>
        </div>
      )}
    </div>
  )
}

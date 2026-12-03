'use client'

import { LuMoon, LuSun } from 'react-icons/lu'

// Flips the .dark class on <html> and remembers the choice. The icon is picked by CSS
// (dark: classes), so server and client render the same markup.
export default function ThemeToggle() {
  const toggle = () => {
    const dark = document.documentElement.classList.toggle('dark')
    try { localStorage.setItem('theme', dark ? 'dark' : 'light') } catch {}
  }
  return (
    <button type="button" onClick={toggle} title="Switch light or dark mode" aria-label="Switch light or dark mode"
      className="rounded-full p-2 text-stone-500 transition hover:bg-stone-900/5 hover:text-ink">
      <LuMoon className="size-4 dark:hidden" />
      <LuSun className="hidden size-4 dark:block" />
    </button>
  )
}

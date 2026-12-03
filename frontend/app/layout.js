import { Suspense } from 'react'
import { Geist, Geist_Mono } from 'next/font/google'
import Nav, { NavFallback } from '@/components/Nav'
import { APP_NAME, TAGLINE } from '@/lib/brand'
import './globals.css'

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] })
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] })

export const metadata = {
  title: { default: `${APP_NAME} · ${TAGLINE}`, template: `%s · ${APP_NAME}` },
  description: 'Find hikes, book a spot, see the weather and the map, and meet people who hike like you.',
}

const THEME_SCRIPT = `try{var t=localStorage.getItem('theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`

export default function RootLayout({ children }) {
  return (
    // suppressHydrationWarning: the script below adds the "dark" class before React loads
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* apply the saved theme (or the system one) before the first paint, so there is no flash */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col font-sans">
        {/* Nav reads the login cookie, so it streams in; the rest of the shell renders instantly */}
        <Suspense fallback={<NavFallback />}>
          <Nav />
        </Suspense>
        <main className="flex-1">{children}</main>
        <footer className="relative border-t border-stone-900/5 bg-canvas py-8 text-center text-xs text-stone-500">
          {APP_NAME} · Maps © OpenStreetMap contributors · Weather by Open-Meteo
        </footer>
      </body>
    </html>
  )
}

import { NextResponse } from 'next/server'

// Optimistic check only: is there a token cookie at all?
// Pages still verify the token (lib/dal.js -> server/auth.js), because a cookie can be expired or fake.
// Logged-in users are sent away from /login and /signup by those pages, not here: an expired
// cookie would otherwise bounce between /login and /hikes forever.
const PROTECTED = ['/hikes', '/profile', '/people', '/users']

export function proxy(req) {
  const path = req.nextUrl.pathname
  const hasToken = req.cookies.has('token')

  if (!hasToken && PROTECTED.some((p) => path === p || path.startsWith(p + '/'))) {
    return NextResponse.redirect(new URL('/login', req.nextUrl))
  }
  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|svg|jpg|ico)$).*)'],
}

import 'server-only'
import { cookies } from 'next/headers'

// The login JWT lives in an httpOnly cookie: browser JavaScript can never read it.
const COOKIE = 'token'

export async function getToken() {
  return (await cookies()).get(COOKIE)?.value
}

export async function setToken(token) {
  ;(await cookies()).set(COOKIE, token, {
    httpOnly: true,
    // browsers accept secure cookies on http://localhost, so this only needs turning off to test
    // over plain HTTP on another host (COOKIE_INSECURE=true)
    secure: process.env.COOKIE_INSECURE !== 'true',
    sameSite: 'lax',
    path: '/',
    expires: tokenExpiry(token),
  })
}

export async function clearToken() {
  ;(await cookies()).delete(COOKIE)
}

// Expire the cookie together with the JWT. The payload is only read here, not trusted:
// server/auth.js verifies the signature on every request.
function tokenExpiry(token) {
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString())
    if (payload.exp) return new Date(payload.exp * 1000)
  } catch {}
  return new Date(Date.now() + 60 * 60 * 1000) // fallback: 1 hour
}

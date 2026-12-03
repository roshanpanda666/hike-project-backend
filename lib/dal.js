import 'server-only'
import { cache } from 'react'
import { redirect } from 'next/navigation'
import { api } from './api'
import { getToken } from './session'

// The logged-in user (with populated hikes), or null. Cached per request.
export const getCurrentUser = cache(async () => {
  if (!(await getToken())) return null
  const res = await api('/auth/me')
  return res.ok ? res.data : null
})

// For pages that need a login: sends visitors to /login.
export async function requireUser() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  return user
}

// Use after an API call in a page: a 401 means the token expired, so log in again.
export function redirectIfUnauthorized(res) {
  if (res.status === 401) redirect('/login')
}

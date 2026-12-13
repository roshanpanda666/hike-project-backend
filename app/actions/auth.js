'use server'

import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { api } from '@/lib/api'
import { setToken, clearToken } from '@/lib/session'

// The visitor's address, as set by the hosting proxy; used for login and signup rate limits.
async function clientIp() {
  const h = await headers()
  return h.get('x-forwarded-for')?.split(',')[0].trim() || h.get('x-real-ip') || undefined
}

export async function login(prevState, formData) {
  const email = String(formData.get('email') || '').trim()
  const password = String(formData.get('password') || '')
  if (!email || !password) {
    return { error: 'Enter your email and password.', email }
  }

  const res = await api('/auth/login', { method: 'POST', body: { email, password }, ip: await clientIp() })
  if (!res.ok) {
    return { error: res.message || 'Login failed.', email }
  }
  await setToken(res.json.token)
  redirect('/hikes')
}

export async function signup(prevState, formData) {
  const fields = {
    name: String(formData.get('name') || '').trim(),
    email: String(formData.get('email') || '').trim(),
    number: String(formData.get('number') || '').trim(),
    experience: String(formData.get('experience') || 'Beginner'),
  }
  const password = String(formData.get('password') || '')

  if (!fields.name || !fields.email || !fields.number || !password) {
    return { error: 'Fill in every field.', fields }
  }
  if (password.length < 8) {
    return { error: 'Password must be at least 8 characters.', fields }
  }
  if (!/^\d{6,15}$/.test(fields.number)) {
    return { error: 'Phone number must be 6–15 digits.', fields }
  }

  const res = await api('/auth/signup', {
    method: 'POST',
    body: { ...fields, number: Number(fields.number), password },
    ip: await clientIp(),
  })
  if (!res.ok) {
    const message = res.status === 409 ? 'An account with this email already exists.' : res.message
    return { error: message || 'Sign up failed.', fields }
  }
  await setToken(res.json.token)
  redirect('/hikes')
}

export async function logout() {
  // revoke the token on the server too, so a copied cookie stops working
  await api('/auth/logout', { method: 'POST' })
  await clearToken()
  redirect('/login')
}

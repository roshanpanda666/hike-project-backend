'use server'

import { redirect } from 'next/navigation'
import { refresh } from 'next/cache'
import { api } from '@/lib/api'
import { getCurrentUser } from '@/lib/dal'

async function currentUserOrLogin() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  return user
}

// Shared result handling for button actions: { error } shows under the button.
function result(res) {
  if (res.status === 401) redirect('/login')
  if (!res.ok) return { error: res.message || 'Something went wrong.' }
  refresh()
  return { error: null }
}

// Book a hike for the logged-in user. Bound with the hike id.
export async function bookHike(hikeId) {
  const user = await currentUserOrLogin()
  const res = await api(`/users/${user._id}/hikes`, { method: 'POST', body: { hikeId, booked: true } })
  return result(res)
}

// Set booked / paid / completed on one of the user's hikes. Bound with hike id, field, value.
export async function updateBooking(hikeId, field, value) {
  if (!['booked', 'paid', 'completed'].includes(field)) return { error: 'Unknown field.' }
  const user = await currentUserOrLogin()
  const res = await api(`/users/${user._id}/hikes/${hikeId}`, { method: 'PATCH', body: { [field]: value } })
  return result(res)
}

// Follow another user. Bound with their id.
export async function followUser(userId) {
  const user = await currentUserOrLogin()
  const res = await api(`/users/${user._id}/following`, { method: 'POST', body: { userId } })
  return result(res)
}

'use server'

import { redirect } from 'next/navigation'
import { refresh } from 'next/cache'
import { api, apiUpload } from '@/lib/api'
import { getCurrentUser } from '@/lib/dal'

const MAX_BYTES = 5 * 1024 * 1024
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']

async function currentUserOrLogin() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  return user
}

// Checks the uploaded file before sending it on; returns an error message or null.
function checkImage(file) {
  if (!file || typeof file === 'string' || file.size === 0) return 'Choose an image first.'
  if (!IMAGE_TYPES.includes(file.type)) return 'Use a JPEG, PNG, WebP or GIF image.'
  if (file.size > MAX_BYTES) return 'Image is too large (max 5 MB).'
  return null
}

export async function updateProfile(prevState, formData) {
  const user = await currentUserOrLogin()
  const fields = {
    name: String(formData.get('name') || '').trim(),
    bio: String(formData.get('bio') || '').trim(),
    homeLocation: String(formData.get('homeLocation') || '').trim(),
    experience: String(formData.get('experience') || ''),
  }
  if (!fields.name) return { error: 'Name cannot be empty.', fields }
  if (fields.bio.length > 300) return { error: 'Bio can be at most 300 characters.', fields }

  const res = await api(`/users/${user._id}`, { method: 'PATCH', body: fields })
  if (res.status === 401) redirect('/login')
  if (!res.ok) return { error: res.message || 'Could not save.', fields }
  redirect('/profile')
}

export async function uploadAvatar(prevState, formData) {
  const user = await currentUserOrLogin()
  const file = formData.get('photo')
  const problem = checkImage(file)
  if (problem) return { error: problem }

  const body = new FormData()
  body.append('photo', file)
  const res = await apiUpload(`/users/${user._id}/avatar`, body)
  if (res.status === 401) redirect('/login')
  if (!res.ok) return { error: res.message || 'Upload failed.' }
  refresh()
  return { error: null, ok: true }
}

export async function removeAvatar() {
  const user = await currentUserOrLogin()
  const res = await api(`/users/${user._id}/avatar`, { method: 'DELETE' })
  if (res.status === 401) redirect('/login')
  if (!res.ok) return { error: res.message || 'Could not remove.' }
  refresh()
  return { error: null }
}

// Bound with the hike id.
export async function uploadHikePhoto(hikeId, prevState, formData) {
  await currentUserOrLogin()
  const file = formData.get('photo')
  const problem = checkImage(file)
  if (problem) return { error: problem }

  const body = new FormData()
  body.append('caption', String(formData.get('caption') || '').slice(0, 200))
  body.append('photo', file)
  const res = await apiUpload(`/hikes/${hikeId}/photos`, body)
  if (res.status === 401) redirect('/login')
  if (!res.ok) return { error: res.message || 'Upload failed.' }
  refresh()
  return { error: null, ok: true, at: Date.now() }
}

// Bound with hike id and photo id.
export async function deleteHikePhoto(hikeId, photoId) {
  await currentUserOrLogin()
  const res = await api(`/hikes/${hikeId}/photos/${photoId}`, { method: 'DELETE' })
  if (res.status === 401) redirect('/login')
  if (!res.ok) return { error: res.message || 'Could not delete.' }
  refresh()
  return { error: null }
}

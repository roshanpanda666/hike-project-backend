import User from '../models/user.js'
import { findSimilarUsers } from '../similarity.js'
import { saveImage, removeUpload } from '../uploads.js'
import { HttpError } from '../http.js'

// GET /api/users/:id - other users' email and phone number are never returned; only your own
export async function getUser({ params, user }) {
  const isSelf = params.id === user.id
  const doc = await User.findById(params.id)
    .select(isSelf ? '' : '-email -number -posts')
    .populate('hikes.hike', 'name location difficulty terrain hiketype startdate enddate photos')
  if (!doc) throw new HttpError(404, 'user not found')
  const data = doc.toJSON()
  // whether someone paid is between them and the organiser
  if (!isSelf) data.hikes = (data.hikes || []).map(({ hike, booked, completed }) => ({ hike, booked, completed }))
  return [200, { message: 'user found', data }]
}

// GET /api/users/:id/similar?limit=10&page=1
export async function getSimilarUsers({ params, query }) {
  const limit = query.limit === undefined ? 10 : Number(query.limit)
  const page = query.page === undefined ? 1 : Number(query.page)
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw new HttpError(400, 'limit must be a whole number from 1 to 50')
  if (!Number.isInteger(page) || page < 1) throw new HttpError(400, 'page must be a whole number from 1')

  const result = await findSimilarUsers(params.id, { limit, page })
  if (!result) throw new HttpError(404, 'user not found')
  return [200, {
    message: result.basis === 'similar' ? 'similar users found' : 'no similar users yet; showing popular hikers',
    basis: result.basis,
    data: result.data,
    count: result.data.length,
    total: result.total,
    page,
    limit,
  }]
}

// PATCH /api/users/:id/experience   body: { experience }
export async function updateExperience({ params, body }) {
  if (!body.experience) throw new HttpError(400, 'experience is required')
  const data = await User.findByIdAndUpdate(params.id, { $set: { experience: body.experience } }, { returnDocument: 'after', runValidators: true })
  if (!data) throw new HttpError(404, 'user not found')
  return [200, { message: 'experience updated', data }]
}

// PATCH /api/users/:id   body: any of { name, bio, homeLocation, experience }
const PROFILE_FIELDS = ['name', 'bio', 'homeLocation', 'experience']
export async function updateProfile({ params, body }) {
  const update = {}
  for (const field of PROFILE_FIELDS) {
    const value = body[field]
    if (value === undefined) continue
    if (typeof value !== 'string') throw new HttpError(400, `${field} must be text`)
    update[field] = value
  }
  if (Object.keys(update).length === 0) throw new HttpError(400, `send at least one of: ${PROFILE_FIELDS.join(', ')}`)
  if (update.name !== undefined && !update.name.trim()) throw new HttpError(400, 'name cannot be empty')

  const data = await User.findByIdAndUpdate(params.id, { $set: update }, { returnDocument: 'after', runValidators: true })
  if (!data) throw new HttpError(404, 'user not found')
  return [200, { message: 'profile updated', data }]
}

// POST /api/users/:id/avatar   multipart field "photo"
export async function uploadAvatar({ params, form }) {
  const url = await saveImage(form?.get('photo'), 'avatars')
  const old = await User.findByIdAndUpdate(params.id, { $set: { avatar: url } })
  if (!old) {
    await removeUpload(url)
    throw new HttpError(404, 'user not found')
  }
  await removeUpload(old.avatar) // replace: the previous picture is deleted
  return [200, { message: 'avatar updated', data: { avatar: url } }]
}

// DELETE /api/users/:id/avatar
export async function removeAvatar({ params }) {
  const old = await User.findByIdAndUpdate(params.id, { $set: { avatar: '' } })
  if (!old) throw new HttpError(404, 'user not found')
  await removeUpload(old.avatar)
  return [200, { message: 'avatar removed' }]
}

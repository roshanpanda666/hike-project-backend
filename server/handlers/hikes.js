import mongoose from 'mongoose'
import Hike from '../models/hike.js'
import User from '../models/user.js'
import { saveImage, removeUpload } from '../uploads.js'
import { HttpError } from '../http.js'

// public fields of the people on a hike (never email or phone)
const PERSON_FIELDS = 'name experience avatar bio'

// fields a client may set; peoplecoming is managed by POST /api/users/:id/hikes
const HIKE_FIELDS = ['name', 'startdate', 'enddate', 'difficulty', 'location', 'instructor', 'terrain', 'hiketype']

function pickHikeFields(body) {
  const data = {}
  for (const field of HIKE_FIELDS) if (body[field] !== undefined) data[field] = body[field]
  if (Object.keys(data).length === 0) throw new HttpError(400, `send at least one of: ${HIKE_FIELDS.join(', ')}`)
  return data
}

// Admins (ADMIN_EMAILS in .env, comma-separated) manage every hike; others only hikes they created.
function canManage(hike, user) {
  const admins = (process.env.ADMIN_EMAILS || '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean)
  return admins.includes(String(user.email).toLowerCase()) || (hike.createdBy && String(hike.createdBy) === user.id)
}

async function manageableHike(id, user) {
  const hike = await Hike.findById(id).select('createdBy')
  if (!hike) throw new HttpError(404, 'hike not found')
  if (!canManage(hike, user)) throw new HttpError(403, 'Only the person who created this hike (or an admin) can change it')
}

// most photos one person may add to one hike (keeps the disk from filling up)
const MAX_PHOTOS_PER_USER = 30

// POST /api/hikes
export async function createHike({ body, user }) {
  const data = await Hike.create({ ...pickHikeFields(body), createdBy: user._id })
  return [201, { message: 'hike created', data }]
}

// GET /api/hikes?location=...&difficulty=...   (exact-match query string filters)
export async function getHikes({ query }) {
  // only known hike fields, and only plain strings, can be used as filters
  const filter = {}
  for (const field of HIKE_FIELDS) if (typeof query[field] === 'string') filter[field] = query[field]
  const data = await Hike.find(filter).populate('peoplecoming', PERSON_FIELDS)
  return [200, { message: 'hikes found', data, count: data.length }]
}

// GET /api/hikes/:id
export async function getHike({ params }) {
  const data = await Hike.findById(params.id).populate('peoplecoming', PERSON_FIELDS).populate('photos.user', 'name avatar')
  if (!data) throw new HttpError(404, 'hike not found')
  return [200, { message: 'hike found', data }]
}

// PATCH /api/hikes/:id
export async function updateHike({ params, body, user }) {
  await manageableHike(params.id, user)
  const data = await Hike.findByIdAndUpdate(params.id, { $set: pickHikeFields(body) }, { returnDocument: 'after', runValidators: true })
  if (!data) throw new HttpError(404, 'hike not found')
  return [200, { message: 'hike updated', data }]
}

// DELETE /api/hikes/:id - also removes the hike from every user's hikes list, and its photos
export async function deleteHike({ params, user }) {
  await manageableHike(params.id, user)
  const hike = await Hike.findByIdAndDelete(params.id)
  if (!hike) throw new HttpError(404, 'hike not found')
  await User.updateMany({ 'hikes.hike': hike._id }, { $pull: { hikes: { hike: hike._id } } })
  await Promise.all((hike.photos || []).map((p) => removeUpload(p.url)))
  return [200, { message: 'hike deleted' }]
}

// POST /api/hikes/:id/photos   multipart: photo, caption?  - only people booked on the hike
// number of photos on a hike uploaded by userId (aggregation expression)
const myPhotoCount = (userId) => ({ $size: { $filter: { input: { $ifNull: ['$photos', []] }, cond: { $eq: ['$$this.user', userId] } } } })

export async function addPhoto({ params, user, form }) {
  if (!(await User.exists({ _id: user._id, 'hikes.hike': params.id }))) {
    if (!(await Hike.exists({ _id: params.id }))) throw new HttpError(404, 'hike not found')
    throw new HttpError(403, 'Book this hike to add photos to it')
  }
  const [mine] = await Hike.aggregate([
    { $match: { _id: new mongoose.Types.ObjectId(params.id) } },
    { $project: { n: myPhotoCount(user._id) } },
  ])
  if ((mine?.n || 0) >= MAX_PHOTOS_PER_USER) throw new HttpError(429, `You can add up to ${MAX_PHOTOS_PER_USER} photos to a hike`)
  const url = await saveImage(form?.get('photo'), 'hikes')
  const caption = typeof form?.get('caption') === 'string' ? form.get('caption').slice(0, 200) : ''
  // the cap is checked again inside the update, so uploads sent at the same moment cannot pass it
  const hike = await Hike.findOneAndUpdate(
    { _id: params.id, $expr: { $lt: [myPhotoCount(user._id), MAX_PHOTOS_PER_USER] } },
    { $push: { photos: { url, user: user._id, caption } } },
    { returnDocument: 'after', runValidators: true },
  ).populate('photos.user', 'name avatar')
  if (!hike) {
    await removeUpload(url)
    if (!(await Hike.exists({ _id: params.id }))) throw new HttpError(404, 'hike not found')
    throw new HttpError(429, `You can add up to ${MAX_PHOTOS_PER_USER} photos to a hike`)
  }
  return [201, { message: 'photo added', data: hike.photos.at(-1) }]
}

// DELETE /api/hikes/:id/photos/:photoId - only the person who uploaded it
export async function deletePhoto({ params, user }) {
  const hike = await Hike.findOne({ _id: params.id, 'photos._id': params.photoId }, { 'photos.$': 1 })
  if (!hike) throw new HttpError(404, 'photo not found')
  const photo = hike.photos[0]
  if (String(photo.user) !== user.id) throw new HttpError(403, 'You can only delete your own photos')
  await Hike.updateOne({ _id: params.id }, { $pull: { photos: { _id: params.photoId } } })
  await removeUpload(photo.url)
  return [200, { message: 'photo deleted' }]
}

import User from '../models/user.js'
import Hike from '../models/hike.js'
import { HttpError, isObjectId } from '../http.js'

// POST /api/users/:id/hikes   body: { hikeId, booked?, paid? }
// Adds a hike to the user and the user to the hike's peoplecoming.
export async function addHike({ params, body }) {
  const userId = params.id
  const { hikeId, booked, paid } = body
  if (!isObjectId(hikeId)) throw new HttpError(400, 'a valid hikeId is required in the body')
  if (!(await Hike.exists({ _id: hikeId }))) throw new HttpError(404, 'hike not found')

  // match only users that do NOT already have this hike, so it is never added twice
  const user = await User.findOneAndUpdate(
    { _id: userId, 'hikes.hike': { $ne: hikeId } },
    { $push: { hikes: { hike: hikeId, booked: booked ?? false, paid: paid ?? false } } },
    { returnDocument: 'after', runValidators: true },
  ).populate('hikes.hike')

  if (!user) {
    if (!(await User.exists({ _id: userId }))) throw new HttpError(404, 'user not found')
    throw new HttpError(409, `hike already added; use PATCH /api/users/${userId}/hikes/${hikeId} to change it`)
  }

  await Hike.findByIdAndUpdate(hikeId, { $addToSet: { peoplecoming: userId } })
  return [201, { message: 'hike added to user', data: user.hikes }]
}

// PATCH /api/users/:id/hikes/:hikeId   body: any of { booked, paid, completed }
export async function updateHike({ params, body }) {
  const update = {}
  for (const field of ['booked', 'paid', 'completed']) {
    if (body[field] === undefined) continue
    if (typeof body[field] !== 'boolean') throw new HttpError(400, `${field} must be true or false`)
    update[`hikes.$.${field}`] = body[field]
  }
  if (Object.keys(update).length === 0) throw new HttpError(400, 'send at least one of booked, paid, completed')

  const user = await User.findOneAndUpdate(
    { _id: params.id, 'hikes.hike': params.hikeId },
    { $set: update },
    { returnDocument: 'after', runValidators: true },
  ).populate('hikes.hike')
  if (!user) throw new HttpError(404, "hike is not in this user's hikes")
  return [200, { message: 'hike updated', data: user.hikes }]
}

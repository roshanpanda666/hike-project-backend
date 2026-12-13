import User from '../models/user.js'
import { HttpError, isObjectId } from '../http.js'

// POST /api/users/:id/following   body: { userId } - the user in the URL follows userId
export async function follow({ params, body }) {
  const currentId = params.id
  const targetId = body.userId
  if (!isObjectId(targetId)) throw new HttpError(400, 'a valid userId is required in the body')
  if (currentId === targetId) throw new HttpError(400, 'You cannot follow yourself.')

  // check the target first, so a missing target does not leave a half-done follow
  const target = await User.findByIdAndUpdate(targetId, { $addToSet: { follower: currentId } })
  if (!target) throw new HttpError(404, 'user to follow not found')

  // two documents, no transaction (local MongoDB is often a standalone server without them):
  // if the second write fails, undo the first so the pair never disagrees. Retrying is safe ($addToSet).
  let current
  try {
    current = await User.findByIdAndUpdate(currentId, { $addToSet: { following: targetId } }, { returnDocument: 'after' })
      .populate('following', PUBLIC)
    if (!current) throw new HttpError(404, 'user not found')
  } catch (err) {
    if (!target.follower.some((id) => String(id) === currentId)) {
      await User.updateOne({ _id: targetId }, { $pull: { follower: currentId } }).catch(() => {})
    }
    throw err
  }
  return [200, { message: 'now following', data: current.following }]
}

// public fields of other users in follower lists (never email or phone)
const PUBLIC = 'name experience avatar bio homeLocation'

// GET /api/users/:id/followers
export async function getFollowers({ params }) {
  const user = await User.findById(params.id).populate('follower', PUBLIC)
  if (!user) throw new HttpError(404, 'user not found')
  return [200, { message: 'followers found', data: user.follower, count: user.follower.length }]
}

// GET /api/users/:id/following
export async function getFollowing({ params }) {
  const user = await User.findById(params.id).populate('following', PUBLIC)
  if (!user) throw new HttpError(404, 'user not found')
  return [200, { message: 'following found', data: user.following, count: user.following.length }]
}

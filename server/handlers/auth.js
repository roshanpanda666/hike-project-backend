import User from '../models/user.js'
import { signToken } from '../auth.js'
import { HttpError } from '../http.js'
import * as limit from '../rate-limit.js'

const MINUTE = 60_000

// POST /api/auth/signup
export async function signup({ body, ip }) {
  // a few accounts per address per hour: slows down bots and email probing
  // (signup still answers 409 for a taken email; hiding that fully needs email verification)
  if (ip) limit.hit(`signup:ip:${ip}`, 5, 60 * MINUTE)
  // only profile fields; relations (hikes, follows, posts) have their own routes
  const { name, password, number, experience } = body
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : body.email
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'a valid email is required')
  if (typeof password !== 'string' || password.length < 8) throw new HttpError(400, 'password must be at least 8 characters')
  if (!/^\d{6,15}$/.test(String(number ?? ''))) throw new HttpError(400, 'number must be 6-15 digits')
  // the same address in another case is the same person
  if (await User.exists({ email }).collation({ locale: 'en', strength: 2 })) throw new HttpError(409, 'email already exists')
  const user = await User.create({ name, email, password, number: Number(number), experience })
  return [201, { message: 'user created', token: signToken(user), data: user }]
}

// POST /api/auth/login
export async function login({ body, ip }) {
  const { email, password } = body
  // strings only: blocks query operators like {"email":{"$ne":null}}
  if (typeof email !== 'string' || typeof password !== 'string') throw new HttpError(400, 'provide an email and password')

  // brute force: at most 20 tries per address and 5 failures per account every 15 minutes
  const accountKey = `login:email:${email.trim().toLowerCase()}`
  if (ip) limit.hit(`login:ip:${ip}`, 20, 15 * MINUTE)
  limit.check(accountKey, 5, 15 * MINUTE)

  // case-insensitive: older accounts may have been stored with capitals
  const user = await User.findOne({ email: email.trim() }).collation({ locale: 'en', strength: 2 }).select('+password')
  // same message for unknown email and wrong password, so the response does not reveal which emails exist
  if (!user || !(await user.comparePassword(password))) {
    limit.hit(accountKey, 5, 15 * MINUTE)
    throw new HttpError(401, 'Invalid email or password')
  }
  limit.reset(accountKey)
  return [200, { message: 'logged in', token: signToken(user) }]
}

// POST /api/auth/logout - ends every login of this user: tokens issued before now stop working
export async function logout({ user }) {
  await User.updateOne({ _id: user._id }, { $inc: { tokenVersion: 1 } })
  return [200, { message: 'logged out' }]
}

// GET /api/auth/me - the logged-in user, with their hikes
export async function me({ user }) {
  const data = await User.findById(user.id).populate('hikes.hike')
  return [200, { message: 'logged in user', data }]
}

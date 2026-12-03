import User from '../models/user.js'
import { signToken } from '../auth.js'
import { HttpError } from '../http.js'

// POST /api/auth/signup
export async function signup({ body }) {
  // only profile fields; relations (hikes, follows, posts) have their own routes
  const { name, password, number, experience } = body
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : body.email
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'a valid email is required')
  if (typeof password !== 'string' || password.length < 8) throw new HttpError(400, 'password must be at least 8 characters')
  if (!/^\d{6,15}$/.test(String(number ?? ''))) throw new HttpError(400, 'number must be 6-15 digits')
  // the same address in another case is the same person
  if (await User.exists({ email }).collation({ locale: 'en', strength: 2 })) throw new HttpError(409, 'email already exists')
  const user = await User.create({ name, email, password, number: Number(number), experience })
  return [201, { message: 'user created', token: signToken(user._id), data: user }]
}

// POST /api/auth/login
export async function login({ body }) {
  const { email, password } = body
  // strings only: blocks query operators like {"email":{"$ne":null}}
  if (typeof email !== 'string' || typeof password !== 'string') throw new HttpError(400, 'provide an email and password')

  // case-insensitive: older accounts may have been stored with capitals
  const user = await User.findOne({ email: email.trim() }).collation({ locale: 'en', strength: 2 }).select('+password')
  // same message for unknown email and wrong password, so the response does not reveal which emails exist
  if (!user || !(await user.comparePassword(password))) throw new HttpError(401, 'Invalid email or password')
  return [200, { message: 'logged in', token: signToken(user._id) }]
}

// GET /api/auth/me - the logged-in user, with their hikes
export async function me({ user }) {
  const data = await User.findById(user.id).populate('hikes.hike')
  return [200, { message: 'logged in user', data }]
}

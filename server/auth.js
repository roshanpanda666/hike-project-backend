import jwt from 'jsonwebtoken'
import User from './models/user.js'
import { HttpError } from './http.js'

// The token carries the user's tokenVersion; logout bumps it, so older tokens stop working.
export function signToken(user) {
  return jwt.sign({ id: String(user._id), v: user.tokenVersion || 0 }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  })
}

// The user a token belongs to. Throws 401 for a missing, invalid, expired or revoked token.
export async function userFromToken(token) {
  if (!token) throw new HttpError(401, 'You are not logged in, please log in to use the app')
  let decoded
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET)
  } catch {
    throw new HttpError(401, 'Invalid or expired token. Please log in again.')
  }
  const user = await User.findById(decoded.id)
  if (!user) throw new HttpError(401, 'The user belonging to this token no longer exists.')
  // tokens from before tokenVersion existed have no v: they count as version 0
  if ((decoded.v || 0) !== (user.tokenVersion || 0)) throw new HttpError(401, 'This login has ended. Please log in again.')
  return user
}

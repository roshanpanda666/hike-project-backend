import mongoose from 'mongoose'

// placeholder values from .env.example and docs that must never sign real tokens
const WEAK_SECRETS = new Set(['change-me', 'changeme', 'secret', 'your-secret'])

// One shared connection per server process. Kept on globalThis so `next dev` hot reloads
// reuse it instead of opening a new connection on every change.
export function connectDb() {
  if (!process.env.MONGOURI) throw new Error('MONGOURI is not set (see .env.example)')
  const secret = process.env.JWT_SECRET
  if (!secret) throw new Error('JWT_SECRET is not set (see .env.example)')
  if (secret.length < 32 || WEAK_SECRETS.has(secret)) {
    throw new Error('JWT_SECRET is too weak: use a random string of at least 32 characters (see .env.example)')
  }
  globalThis.__mongo ??= mongoose.connect(process.env.MONGOURI).catch((err) => {
    globalThis.__mongo = null // let the next request try again
    throw err
  })
  return globalThis.__mongo
}

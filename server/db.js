import mongoose from 'mongoose'

// One shared connection per server process. Kept on globalThis so `next dev` hot reloads
// reuse it instead of opening a new connection on every change.
export function connectDb() {
  if (!process.env.MONGOURI) throw new Error('MONGOURI is not set (see .env.example)')
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not set (see .env.example)')
  globalThis.__mongo ??= mongoose.connect(process.env.MONGOURI).catch((err) => {
    globalThis.__mongo = null // let the next request try again
    throw err
  })
  return globalThis.__mongo
}

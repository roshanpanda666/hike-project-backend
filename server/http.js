// Errors that become an HTTP response: throw new HttpError(404, 'hike not found')
export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

// 24-character hex MongoDB ObjectId
export const isObjectId = (value) => typeof value === 'string' && /^[a-f\d]{24}$/i.test(value)

// Turns any error into { status, json }. Unexpected errors are logged, never sent.
export function errorResponse(err) {
  if (err instanceof HttpError && err.status < 500) return reply(err.status, err.message)
  if (err?.name === 'CastError') return reply(400, `invalid ${err.path}: ${err.value}`)
  if (err?.name === 'ValidationError') return reply(400, err.message)
  if (err?.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'value'
    return reply(409, `${field} already exists`)
  }
  if (err?.name === 'MongooseServerSelectionError' || err?.name === 'MongoNetworkError') {
    console.error(err)
    return reply(503, 'Cannot reach the database. Try again in a moment.')
  }
  console.error(err)
  return reply(500, 'server error')
}

const reply = (status, message) => ({ status, json: { message } })

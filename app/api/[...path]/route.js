import { dispatch } from '@/server/api'

// The REST API for other clients (Postman, a future mobile app): /api/auth/login, /api/hikes, ...
// Every endpoint is in server/api.js. Log in with POST /api/auth/login and send the token as
// "Authorization: Bearer <token>". The site itself does not use these URLs; its pages call the
// same table in-process (lib/api.js).
const MAX_UPLOAD = 6 * 1024 * 1024 // one 5 MB image plus form overhead
const MAX_JSON = 100 * 1024

// Reads the body as a stream and stops as soon as it passes `limit` bytes, so a huge or
// chunked (no Content-Length) request cannot fill the server's memory. null = too large.
async function readLimited(request, limit) {
  if (Number(request.headers.get('content-length') || 0) > limit) return null
  if (!request.body) return new Uint8Array()
  const chunks = []
  let size = 0
  for await (const chunk of request.body) {
    size += chunk.byteLength
    if (size > limit) return null
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

// The first address in X-Forwarded-For, as set by the hosting proxy (Vercel, nginx).
// Behind no proxy a client can fake this header, so the per-account login limit matters more.
function clientIp(request) {
  return request.headers.get('x-forwarded-for')?.split(',')[0].trim() || request.headers.get('x-real-ip') || undefined
}

async function handle(request, { params }) {
  const { path } = await params
  const url = new URL(request.url)
  const header = request.headers.get('authorization')
  const token = /^bearer /i.test(header || '') ? header.slice(7).trim() : undefined
  // an encoded slash inside one segment must not reach a different endpoint
  if (path.some((segment) => segment.includes('/'))) return json({ message: 'route not found' }, 404)

  let body = {}
  let form = null
  const type = request.headers.get('content-type') || ''
  if (type.includes('application/json')) {
    const bytes = await readLimited(request, MAX_JSON)
    if (!bytes) return json({ message: 'request body is too large' }, 413)
    const text = Buffer.from(bytes).toString('utf8')
    if (text) {
      try {
        body = JSON.parse(text)
        // like Express's strict JSON parser: only objects and arrays
        if (body === null || typeof body !== 'object') throw new Error('not an object')
      } catch {
        return json({ message: 'invalid JSON body' }, 400)
      }
    }
  } else if (type.includes('multipart/form-data')) {
    const bytes = await readLimited(request, MAX_UPLOAD)
    if (!bytes) return json({ message: 'Image is too large (max 5 MB)' }, 413)
    try {
      form = await new Response(bytes, { headers: { 'content-type': type } }).formData()
    } catch {
      return json({ message: 'invalid form data' }, 400)
    }
    for (const [key, value] of form) if (typeof value === 'string') body[key] = value
  }

  const { status, json: result } = await dispatch({
    method: request.method === 'HEAD' ? 'GET' : request.method,
    path: '/' + path.join('/'),
    query: Object.fromEntries(url.searchParams),
    body,
    form,
    token,
    ip: clientIp(request),
  })
  return json(result, status)
}

// API answers can hold personal data: never let a browser or proxy cache them
const json = (body, status) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

export { handle as GET, handle as HEAD, handle as POST, handle as PATCH, handle as PUT, handle as DELETE }

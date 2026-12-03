import { readUpload, CONTENT_TYPES } from '@/server/uploads'

// Serves uploaded photos: /uploads/<folder>/<uuid>.<ext>. Only that exact shape is accepted,
// so nothing outside the upload folder can be read.
const SAFE = /^[a-z]+\/[a-f0-9-]{36}\.(jpg|png|webp|gif)$/

export async function GET(request, { params }) {
  const path = (await params).path.join('/')
  const match = SAFE.exec(path)
  const file = match && (await readUpload(path))
  if (!file) return new Response('Not found', { status: 404 })

  return new Response(file, {
    headers: {
      'Content-Type': CONTENT_TYPES[match[1]],
      'Cache-Control': 'public, max-age=604800, immutable', // names are random and never reused
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'", // served as an image only, never as a page
    },
  })
}

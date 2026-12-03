import fs from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'
import { HttpError } from './http.js'

// Uploaded images live on disk in UPLOAD_DIR (default: ./uploads) and are served at /uploads/<folder>/<file>.
export const UPLOAD_ROOT = path.resolve(/* turbopackIgnore: true */ process.env.UPLOAD_DIR || path.join(/* turbopackIgnore: true */ process.cwd(), 'uploads'))
export const MAX_BYTES = 5 * 1024 * 1024 // 5 MB

const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' }
export const CONTENT_TYPES = Object.fromEntries(Object.entries(TYPES).map(([type, ext]) => [ext, type]))

// first bytes of each format: the browser's content type can lie, the file's bytes cannot
const SIGNATURES = {
  jpg: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  png: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  gif: (b) => ['GIF87a', 'GIF89a'].includes(b.subarray(0, 6).toString('latin1')),
  webp: (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP',
}

// Checks and saves one uploaded image (a File from FormData). Returns its public URL.
export async function saveImage(file, folder) {
  if (!file || typeof file === 'string' || file.size === 0) throw new HttpError(400, "Attach an image in the 'photo' field")
  const ext = TYPES[file.type]
  if (!ext) throw new HttpError(400, 'Only JPEG, PNG, WebP or GIF images can be uploaded')
  if (file.size > MAX_BYTES) throw new HttpError(413, 'Image is too large (max 5 MB)')

  const bytes = Buffer.from(await file.arrayBuffer())
  if (!SIGNATURES[ext](bytes)) throw new HttpError(400, 'That file is not a valid image')

  const dir = path.join(/* turbopackIgnore: true */ UPLOAD_ROOT, folder)
  await fs.mkdir(dir, { recursive: true })
  const name = `${crypto.randomUUID()}.${ext}` // random name: never trust the uploaded file name
  await fs.writeFile(path.join(/* turbopackIgnore: true */ dir, name), bytes)
  return `/uploads/${folder}/${name}`
}

// Deletes a previously uploaded file by its public URL. Ignores anything outside the upload folder.
export async function removeUpload(url) {
  if (typeof url !== 'string' || !url.startsWith('/uploads/')) return
  const file = path.resolve(/* turbopackIgnore: true */ UPLOAD_ROOT, url.slice('/uploads/'.length))
  if (!file.startsWith(UPLOAD_ROOT + path.sep)) return
  await fs.unlink(file).catch(() => {})
}

// Reads an uploaded file for serving. `relative` must already be validated ("<folder>/<uuid>.<ext>").
export async function readUpload(relative) {
  const file = path.resolve(/* turbopackIgnore: true */ UPLOAD_ROOT, relative)
  if (!file.startsWith(UPLOAD_ROOT + path.sep)) return null
  try {
    return await fs.readFile(file)
  } catch {
    return null
  }
}

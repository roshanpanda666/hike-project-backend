import 'server-only'
import { getToken } from './session'

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:4000'

// Calls the Express API from the Next.js server, adding the logged-in user's token.
// Never throws for HTTP errors: returns { ok, status, data, message }.
export async function api(path, { method = 'GET', body } = {}) {
  const token = await getToken()
  let res
  try {
    res = await fetch(`${BACKEND_URL}/api${path}`, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store',
    })
  } catch {
    return { ok: false, status: 503, data: null, message: 'Cannot reach the server. Is the backend running?' }
  }
  const json = await res.json().catch(() => ({}))
  return { ok: res.ok, status: res.status, data: json.data ?? null, message: json.message, json }
}

// Sends a multipart form (file upload) to the Express API with the user's token.
export async function apiUpload(path, formData, { method = 'POST' } = {}) {
  const token = await getToken()
  let res
  try {
    res = await fetch(`${BACKEND_URL}/api${path}`, {
      method,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData, // fetch sets the multipart boundary itself
      cache: 'no-store',
    })
  } catch {
    return { ok: false, status: 503, data: null, message: 'Cannot reach the server. Is the backend running?' }
  }
  const json = await res.json().catch(() => ({}))
  return { ok: res.ok, status: res.status, data: json.data ?? null, message: json.message, json }
}

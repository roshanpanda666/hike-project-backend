import 'server-only'
import { dispatch } from '@/server/api'
import { getToken } from './session'

// Calls the API in-process (no HTTP hop) as the logged-in user, using the same route table
// as /api/* (server/api.js). Never throws for API errors: returns { ok, status, data, message, json }.
export async function api(path, { method = 'GET', body, ip } = {}) {
  const [pathname, search = ''] = path.split('?')
  const { status, json } = await dispatch({
    method,
    path: pathname,
    query: Object.fromEntries(new URLSearchParams(search)),
    body,
    token: await getToken(),
    ip,
  })
  return { ok: status < 400, status, data: json.data ?? null, message: json.message, json }
}

// Same, for a multipart form (file upload).
export async function apiUpload(path, formData, { method = 'POST' } = {}) {
  const body = {}
  for (const [key, value] of formData) if (typeof value === 'string') body[key] = value
  const { status, json } = await dispatch({ method, path, body, form: formData, token: await getToken() })
  return { ok: status < 400, status, data: json.data ?? null, message: json.message, json }
}

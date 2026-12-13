import 'server-only'
import { connectDb } from './db.js'
import { userFromToken } from './auth.js'
import { HttpError, isObjectId, errorResponse } from './http.js'
import * as auth from './handlers/auth.js'
import * as users from './handlers/users.js'
import * as social from './handlers/social.js'
import * as posts from './handlers/posts.js'
import * as bookings from './handlers/bookings.js'
import * as hikes from './handlers/hikes.js'
import * as treks from './handlers/treks.js'

// Every API endpoint, in one table. Used by both:
//   - app/api/[...path]/route.js  (HTTP: Postman, other clients; token in "Authorization: Bearer")
//   - lib/api.js                  (pages and server actions, in-process; token from the login cookie)
//
// access: public = no token, login = valid token, self = token AND :id is the logged-in user
const ROUTES = [
  ['POST', '/auth/signup', 'public', auth.signup],
  ['POST', '/auth/login', 'public', auth.login],
  ['POST', '/auth/logout', 'login', auth.logout],
  ['GET', '/auth/me', 'login', auth.me],

  ['GET', '/users/:id', 'login', users.getUser],
  ['PATCH', '/users/:id', 'self', users.updateProfile],
  ['POST', '/users/:id/avatar', 'self', users.uploadAvatar],
  ['DELETE', '/users/:id/avatar', 'self', users.removeAvatar],
  ['GET', '/users/:id/similar', 'login', users.getSimilarUsers],
  ['PATCH', '/users/:id/experience', 'self', users.updateExperience],

  ['GET', '/users/:id/followers', 'login', social.getFollowers],
  ['GET', '/users/:id/following', 'login', social.getFollowing],
  ['POST', '/users/:id/following', 'self', social.follow],

  ['GET', '/users/:id/posts', 'login', posts.getPosts],
  ['POST', '/users/:id/posts', 'self', posts.createPost],
  ['PATCH', '/users/:id/posts/:postId', 'self', posts.updatePost],
  ['DELETE', '/users/:id/posts/:postId', 'self', posts.deletePost],

  ['POST', '/users/:id/hikes', 'self', bookings.addHike],
  ['PATCH', '/users/:id/hikes/:hikeId', 'self', bookings.updateHike],

  ['GET', '/hikes', 'login', hikes.getHikes],
  ['POST', '/hikes', 'login', hikes.createHike],
  ['GET', '/hikes/:id', 'login', hikes.getHike],
  ['PATCH', '/hikes/:id', 'login', hikes.updateHike],
  ['DELETE', '/hikes/:id', 'login', hikes.deleteHike],
  ['POST', '/hikes/:id/photos', 'login', hikes.addPhoto],
  ['DELETE', '/hikes/:id/photos/:photoId', 'login', hikes.deletePhoto],

  // treks listed from trekking operators' websites (scripts/scrape-treks.mjs)
  ['GET', '/treks', 'public', treks.listTreks],
].map(([method, pattern, access, handler]) => ({ method, parts: pattern.split('/').filter(Boolean), access, handler }))

// "/users/abc/similar" against ["users", ":id", "similar"] -> { id: "abc" } or null
function match(parts, segments) {
  if (parts.length !== segments.length) return null
  const params = {}
  for (let i = 0; i < parts.length; i++) {
    if (parts[i].startsWith(':')) params[parts[i].slice(1)] = segments[i]
    else if (parts[i] !== segments[i]) return null
  }
  return params
}

/**
 * Runs one API request.
 *   path:   path after /api, e.g. "/users/123/similar"
 *   query:  plain object of query string values
 *   body:   parsed JSON body (or the text fields of a multipart form)
 *   form:   FormData for uploads, else null
 *   token:  the login token, if any
 *   ip:     the client's IP address, if known (rate limits on login and signup)
 * Returns { status, json }. json has been through JSON (ids and dates are strings), exactly as a client sees it.
 */
export async function dispatch({ method, path, query = {}, body, form = null, token, ip }) {
  const segments = path.split('/').filter(Boolean)
  let found = null
  for (const route of ROUTES) {
    const params = route.method === method && match(route.parts, segments)
    if (params) {
      found = { route, params }
      break
    }
  }
  if (!found) return { status: 404, json: { message: `route not found: ${method} /api${path}` } }

  const { route, params } = found
  try {
    // ids are checked first: an invalid id is 400 even without a token
    for (const [name, value] of Object.entries(params)) {
      if (!isObjectId(value)) throw new HttpError(400, `invalid ${name}: ${value}`)
    }
    await connectDb()
    const user = route.access === 'public' ? null : await userFromToken(token)
    if (route.access === 'self' && params.id !== user.id) throw new HttpError(403, 'You can only change your own account')

    const ctx = { params, query, body: body && typeof body === 'object' ? body : {}, form, user, ip }
    const [status, json] = await route.handler(ctx)
    return { status, json: JSON.parse(JSON.stringify(json)) }
  } catch (err) {
    return errorResponse(err)
  }
}

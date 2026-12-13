# Codebase cleanup: feature folders and REST URLs

> **Note:** the Express backend described here has since been merged into the Next.js app. The URLs and behaviour are unchanged; the code now lives in `server/` (route table in `server/api.js`). See README.md.

This change restructures the backend by feature, moves every endpoint to REST-style URLs, and finishes the hike CRUD. **Every URL changed**, so any Postman collection or client must be updated. The mapping is below.

## New layout

```
index.js                  app setup, routers, 404 + error handler, starts after DB connects
connection.js             unchanged
model/                    hike.js (unchanged), user.js (password hidden, see below)
middleware/
  auth.js                 protect, restrictToSelf          (was controllers/authcontroller.js)
  validateId.js           400 for ids that are not valid ObjectIds
  errorHandler.js         one place that turns errors into JSON responses
controllers/
  auth.js                 signup, login
  users.js                get user, similar users, update experience
  social.js               follow, followers, following
  posts.js                post CRUD
  bookings.js             add a hike to a user, update booked/paid/completed
  hikes.js                hike CRUD
routes/
  auth.js                 /api/auth
  users.js                /api/users           (mounts posts and bookings)
  posts.js                /api/users/:id/posts
  bookings.js             /api/users/:id/hikes
  hikes.js                /api/hikes
```

Removed: `controllers/authcontroller.js`, `controllers/user.js`, `controllers/hike.js`, `routes/user.js`, `routes/hike.js`.

## URL mapping

**Access:** `public` = no token. `login` = needs `Authorization: Bearer <token>`. `self` = needs a token and `:id` must be the logged-in user, otherwise `403`.

### Auth

| Old | New | Access |
|---|---|---|
| `POST /api/user/signup` | `POST /api/auth/signup` | public |
| `POST /api/user/login` | `POST /api/auth/login` | public |
| `POST /api/user/create` | **Removed.** Use `POST /api/auth/signup`. | |
| (new) | `POST /api/auth/logout`: ends every login of the user (older tokens stop working) | login |

### Users

| Old | New | Access |
|---|---|---|
| `GET /api/user/find/:id` | `GET /api/users/:id` | login |
| `GET /api/user/findsimilaruser/:id` | `GET /api/users/:id/similar` | login |
| `PATCH /api/user/edituserexp/:id` | `PATCH /api/users/:id/experience` | self |
| `GET /api/user/findfollowerof/:id` | `GET /api/users/:id/followers` and `GET /api/users/:id/following` | login |
| `PATCH /api/user/increasefollowingof/:id` | `POST /api/users/:id/following` | self |

### Posts

| Old | New | Access |
|---|---|---|
| `GET /api/user/getallpost/:id` | `GET /api/users/:id/posts` | login |
| `PATCH /api/user/doapost/:id` | `POST /api/users/:id/posts` | self |
| `PATCH /api/user/editpost/:id` | `PATCH /api/users/:id/posts/:postId` | self |
| `PATCH /api/user/deletepost/:id` | `DELETE /api/users/:id/posts/:postId` | self |

### A user's hikes (bookings)

| Old | New | Access |
|---|---|---|
| `PATCH /api/user/edithike/:id` | `POST /api/users/:id/hikes` (add) | self |
| `PATCH /api/user/hikecompleted/:id` | `PATCH /api/users/:id/hikes/:hikeId` (update flags) | self |

### Hikes

| Old | New | Access |
|---|---|---|
| `POST /api/hike/create` | `POST /api/hikes` | login (was public) |
| `GET /api/hike/gethikedata` | `GET /api/hikes` | login |
| `GET /api/hike/specifichike/:id` | `GET /api/hikes/:id` | public |
| — | `PATCH /api/hikes/:id` **(new)** | login |
| — | `DELETE /api/hikes/:id` **(new)** | login |

## Request body changes

Ids that moved into the URL are no longer sent in the body. Field names are now consistent.

| Endpoint | Old body | New body |
|---|---|---|
| Follow | `{ "id": "<userId>" }` | `{ "userId": "<userId>" }` |
| Create post | `{ "posts": "text" }` | `{ "content": "text" }` |
| Edit post | `{ "editpostid": "...", "content": "text" }` | `{ "content": "text" }` |
| Delete post | `{ "postid": "..." }` | no body |
| Edit experience | `{ "experiencetobeset": "Expert" }` | `{ "experience": "Expert" }` |
| Add hike to user | `{ "hikeid": "...", "booked", "paid" }` | `{ "hikeId": "...", "booked"?, "paid"? }` |
| Hike completed | `{ "hikeid": "..." }` | `{ "completed": true }` (also accepts `booked`, `paid`) |
| Signup | name, email, password, number | same, plus optional `experience` |

## Response changes

- **Shape:** every success response is now `{ message, data }`, plus `count` on lists. Before, the payload key varied (`finduser`, `findspecifichike`, `edituserexp`, `result`).
- **Errors:** every error is `{ message }` with the right status code:

  | Status | When |
  |---|---|
  | `400` | Bad input, invalid id, invalid JSON |
  | `401` | Not logged in or bad token |
  | `403` | Not your account |
  | `404` | Not found |
  | `409` | Duplicate |
  | `500` | Unexpected (details are logged, not sent) |

- **Narrower `data`:**
  - Create post returns the new post.
  - Edit post returns the edited post.
  - Booking endpoints return the user's `hikes` list.
  - Follow returns the user's `following` list.
  - Before, all of these returned the whole user.
- **Unknown routes** return `404 { message: "route not found: ..." }` instead of Express's HTML page.

## Behaviour changes and fixes

1. **Password hash leak (security).** User responses, including populated followers and following, contained the bcrypt `password` hash. The field is now `select: false` in `model/user.js`, and a `toJSON` transform strips it from the signup response. Login reads it with `.select("+password")`.
2. **Login enumeration.** Login said "user not found" for an unknown email and "Invalid email or password" for a wrong password, which revealed which emails are registered. Both cases now return `401 Invalid email or password`.
3. **Login operator injection.** `{"email": {"$ne": null}}` was passed straight into `findOne`. Login now requires `email` and `password` to be strings.
4. **Invalid ids.** `/api/users/abc` used to return `500` from a Mongoose `CastError`. Every `:id`, `:postId` and `:hikeId` is now checked first and returns `400`.
5. **Duplicate bookings.** Adding a hike the user already has returns `409`. Use `PATCH /api/users/:id/hikes/:hikeId` to change its flags. The check and the insert are one atomic query, so two fast requests cannot both add it.
6. **Booking flags are validated.** `booked`, `paid` and `completed` must be booleans, so `"yes"` returns `400`.
7. **Follow order.** The target user is checked before anything is written. Before, following a missing user still added them to your `following` list before returning `404`.
8. **Delete post.** Deleting a post that does not exist now returns `404`. Before, it returned `200`.
9. **Hike fields are whitelisted.** Create and update accept only `name`, `startdate`, `enddate`, `difficulty`, `location`, `instructor`, `terrain` and `hiketype`. `peoplecoming` is managed only by the booking endpoint.
10. **Deleting a hike** also removes it from every user's `hikes` list.
11. **No per-controller try/catch.** Express 5 forwards errors from async handlers, so controllers just `await`, and `middleware/errorHandler.js` builds every error response.
12. **Startup.** The server starts listening only after MongoDB connects, and exits if the connection fails.
13. **Mongoose 9 deprecation.** `{ new: true }` is replaced with `{ returnDocument: "after" }`.

## Not changed

- **Hike edit and delete permissions:** any logged-in user can edit or delete any hike, because roles (instructor, admin) do not exist yet. Add a `role` field and a `restrictTo(role)` middleware when you build that.
- **Other users' email and phone number** are still returned by `GET /api/users/:id`, followers and following.
- **`GET /api/hikes`** still filters with the raw query string, as before.
- **Old URLs in docs:** `instruction.md` and `BUGFIXES.md` still list the old URLs. This file is the current reference.

## Verification

A 54-request end-to-end test ran against a throwaway local database (`hike_e2e` on `127.0.0.1`, dropped afterwards), not Atlas. It covered every endpoint above. The test passed every success path, and every `400`, `401`, `403`, `404` and `409` case returned the expected status. It also checked:

- No response contains `password`.
- Signup ignores a `hikes` field.
- Hike create ignores `peoplecoming`.
- Booking updates `peoplecoming`.
- Similar users finds the shared hike.
- Deleting a hike removes it from users.

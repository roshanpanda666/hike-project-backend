# Trailkin

Find your trail. Find your people. Book hikes, see the trail map and weather, meet hikers like you.

One Next.js 16 app (App Router, Tailwind CSS v4) with its backend built in: MongoDB through Mongoose, JWT login, image uploads. There is no separate Express server.

## Run it

1. Create `.env` from `.env.example` and set `MONGOURI` and `JWT_SECRET`.
2. Install and start:

   ```
   npm install
   npm run dev
   ```

   Then open http://localhost:3000.

For production: `npm run build && npm start`.

## Pages

| Route | What it does | Login |
|---|---|---|
| `/` | Landing page over a 3D mountain scene | no |
| `/signup`, `/login` | Create an account or log in | no |
| `/hikes` | All hikes, filter by location and difficulty (case-insensitive) | yes |
| `/hikes/[id]` | Hike details, **Book this hike**, trail map, weather, people you should connect with, photos | yes |
| `/profile` | Your profile, upcoming and completed hikes; mark booked, paid or completed | yes |
| `/profile/edit` | Profile photo, name, bio, home location, experience | yes |
| `/users/[id]` | Someone else's profile; **Follow** | yes |
| `/people` | Hikers like you, with reasons; **Follow** | yes |

## How it works

- **One route table for the backend.** Every endpoint is a row in `server/api.js`, with its access rule (`public`, `login`, or `self` = only your own account). Handlers live in `server/handlers/`, models in `server/models/`.
  - Pages and server actions call that table in-process through `lib/api.js` (no HTTP hop, no backend URL).
  - Other clients (Postman, a future mobile app) use the same endpoints over HTTP at `/api/...` through `app/api/[...path]/route.js`, with `Authorization: Bearer <token>` from `POST /api/auth/login`. The URLs are the ones listed in `docs/CLEANUP.md`.
- **Login token.** The JWT from `/api/auth/login` is stored in an httpOnly cookie named `token` (`lib/session.js`). Browser JavaScript cannot read it. The cookie expires when the JWT does, and is always `Secure`. Logging out also revokes the token on the server (`tokenVersion` on the user). Login allows 5 failures per account and 20 tries per IP every 15 minutes; signup allows 5 per IP per hour (`server/rate-limit.js`, in memory, per server process).
- **Trek scraper.** `npm run scrape:treks` is a dry run by default. Add `-- --apply` to write to the database in `MONGOURI`.
- **Auth checks.** `proxy.js` sends visitors without a `token` cookie away from protected pages; this is a quick check only. Each page then verifies the token (`lib/dal.js`, `server/auth.js`). An expired or fake token sends the user to `/login`.
- **Streaming.** Cache Components is on (the Next 16 default), so anything that reads the cookie is wrapped in `<Suspense>`: the nav in `app/layout.js`, and pages through `app/loading.js`. The page shell renders instantly, and the user-specific parts stream in.
- **Photos.** Profile photos and hike photos are uploaded through server actions. Images are stored in `uploads/` (gitignored; change with `UPLOAD_DIR`). Only JPEG, PNG, WebP or GIF up to 5 MB are accepted, checked by the file's bytes, not just its type (`server/uploads.js`). Only people booked on a hike can add photos to it, and only the uploader can delete a photo. `app/uploads/[...path]/route.js` serves them, with headers that stop browsers from treating them as pages. On serverless hosting, local disk is not kept between deploys: move uploads to object storage (S3, R2) before deploying there.
- **Map and weather.** `lib/geo.js` turns the hike's location text into coordinates with Open-Meteo, falling back to Nominatim (OpenStreetMap) for states and regions, and fetches a 16-day forecast from Open-Meteo. Neither needs an API key. Results are cached with `'use cache'`: geocoding for weeks, forecasts for hours. The map is an OpenStreetMap embed.
- **Icons.** `react-icons` (Lucide set). There are no emojis in the UI.
- **Light and dark mode.** The toggle in the nav (`components/ThemeToggle.js`) adds or removes the `dark` class on `<html>` and saves the choice in `localStorage`. Without a saved choice, the system setting is used. A small script in `app/layout.js` applies it before the first paint, so the page does not flash. Dark mode mostly works by remapping colour variables in `app/globals.css` (the stone scale is reversed, and `surface` and `canvas` change), so most components need no `dark:` classes.
- **Home scene.** `components/Scene.js` is fixed behind the whole home page. Mountain layers sit at different depths in a CSS 3D perspective box. Moving the pointer moves the camera, and scrolling sinks it into the valley all the way to the bottom of the page. The moon (the sun in light mode) arcs down the sky as you scroll and lights the slopes nearest to it. The same light also shows as a sheen on the glass panels (the `glass` utility). Scene colours are CSS variables, so the scene follows the theme. With reduced motion turned on, the scene stays still.

## Files

```
app/                 pages, server actions (actions/), REST API (api/[...path]/), photo serving (uploads/)
components/          UI
lib/                 api.js (calls server/api.js as the logged-in user), session.js (login cookie), dal.js, format.js, geo.js
server/
  api.js             the route table and dispatcher
  handlers/          auth, users, social, posts, bookings, hikes
  models/            user, hike
  similarity.js      similar-user ranking (see docs/SIMILARITY.md)
  auth.js, db.js, http.js, uploads.js
scripts/             repair-references.cjs (npm run repair)
proxy.js             redirects logged-out visitors from protected pages
```

## Not built yet

- Posts: create, edit and delete.
- Followers and following lists.
- Creating, editing and deleting hikes.
- Unfollow.

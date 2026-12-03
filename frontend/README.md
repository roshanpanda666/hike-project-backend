# Trailkin: frontend

Next.js 16 (App Router) and Tailwind CSS v4. It talks to the Express backend in the parent folder.

## Run it

1. **Start the backend** from the repo root:

   ```
   npm start
   ```

   It listens on `PORT` from `.env` (default `4000`).

2. **Point the frontend at the backend.** Create `frontend/.env.local` (copy `.env.example`) and set:

   ```
   BACKEND_URL=http://localhost:4000
   ```

   Use whatever port the backend runs on.

3. **Start the frontend:**

   ```
   cd frontend
   npm install
   npm run dev
   ```

   Then open http://localhost:3000.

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

- **No API calls from the browser.** Pages are server components that call the Express API from the Next.js server (`lib/api.js`). Buttons and forms use server actions (`app/actions/`). The backend URL never reaches the browser, and Express needs no CORS.
- **Login token.** The JWT from `/api/auth/login` is stored in an httpOnly cookie named `token` (`lib/session.js`). Browser JavaScript cannot read it. The cookie expires when the JWT does.
- **Auth checks.** `proxy.js` sends visitors without a `token` cookie away from protected pages; this is a quick check only. Each page then confirms the token with `GET /api/auth/me` (`lib/dal.js`). An expired or fake token sends the user to `/login`.
- **Streaming.** Cache Components is on (the Next 16 default), so anything that reads the cookie is wrapped in `<Suspense>`: the nav in `app/layout.js`, and pages through `app/loading.js`. The page shell renders instantly, and the user-specific parts stream in.
- **Photos.** Profile photos and hike photos are uploaded through server actions. Uploads are limited to 6 MB (`next.config.mjs`). The backend stores them in `uploads/` (gitignored) and accepts JPEG, PNG, WebP or GIF up to 5 MB, checking the file's bytes, not just its type. Only people booked on a hike can add photos to it, and only the uploader can delete a photo. `app/uploads/[...path]/route.js` serves them under this site's own origin. It reads `BACKEND_URL` at runtime; a Next rewrite would fix it at build time.
- **Map and weather.** `lib/geo.js` turns the hike's location text into coordinates with Open-Meteo, falling back to Nominatim (OpenStreetMap) for states and regions, and fetches a 16-day forecast from Open-Meteo. Neither needs an API key. Results are cached with `'use cache'`: geocoding for weeks, forecasts for hours. The map is an OpenStreetMap embed.
- **Icons.** `react-icons` (Lucide set). There are no emojis in the UI.
- **Light and dark mode.** The toggle in the nav (`components/ThemeToggle.js`) adds or removes the `dark` class on `<html>` and saves the choice in `localStorage`. Without a saved choice, the system setting is used. A small script in `app/layout.js` applies it before the first paint, so the page does not flash. Dark mode mostly works by remapping colour variables in `app/globals.css` (the stone scale is reversed, and `surface` and `canvas` change), so most components need no `dark:` classes.
- **Home scene.** `components/Scene.js` is fixed behind the whole home page. Mountain layers sit at different depths in a CSS 3D perspective box. Moving the pointer moves the camera, and scrolling sinks it into the valley all the way to the bottom of the page. The moon (the sun in light mode) arcs down the sky as you scroll and lights the slopes nearest to it. The same light also shows as a sheen on the glass panels (the `glass` utility). Scene colours are CSS variables, so the scene follows the theme. With reduced motion turned on, the scene stays still.

## Files

```
app/
  layout.js, loading.js, page.js      shell, loading skeleton, landing
  login/ signup/ hikes/ hikes/[id]/ profile/ people/
  actions/auth.js                     login, signup, logout
  actions/hikes.js                    book hike, update booking, follow
components/                           Nav, ThemeToggle, Scene, HikeCard, ActionButton, LoginForm, SignupForm, hike/
lib/
  api.js       server-side fetch to Express, adds the token
  session.js   read, set and clear the token cookie
  dal.js       getCurrentUser, requireUser
  format.js    dates and the "why similar" text
proxy.js       redirects logged-out visitors from protected pages
```

## Not built yet

- Posts: create, edit and delete.
- Followers and following lists.
- Creating, editing and deleting hikes.
- Unfollow.

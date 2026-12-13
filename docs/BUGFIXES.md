# Bug fixes

Fixes from a code scan of the backend. Each entry lists the file, the problem, and the change.

## 1. `specifichike` never returned 404

**File:** `controllers/hike.js`

**Problem:** The `return res.status(200)` ran before the "not found" check, so the 404 code was unreachable. An unknown id returned `200` with `findspecifichike: null`. The empty-param check also had no `return`, so it would have sent two responses.

```diff
         if(!req.params.id){
-        res.status(500).json({message:"cant be empty param"})
+        return res.status(400).json({message:"cant be empty param"})
     }
     const findspecifichike=await Hike.findById(req.params.id).populate("peoplecoming")
     console.log(findspecifichike)
-    return res.status(200).json({message:"found it",findspecifichike})
     if(!findspecifichike){
         return res.status(404).json({message:"hike not found"})
     }
+    return res.status(200).json({message:"found it",findspecifichike})
```

## 2. `editexperience` user check never worked

**File:** `controllers/user.js`

**Problem:** `User.findOne({id:userid})` had no `await`, so `finduser` was a Query object, which is always truthy. It also filtered on `id` instead of `_id`. The "user does not exist" branch could never run.

```diff
-        const finduser=User.findOne({id:userid})
+        const finduser=await User.findById(userid)
```

## 3. `getallpost` crashed on an unknown user

**File:** `controllers/user.js`

**Problem:** It logged `finddata.name` before checking whether `finddata` was null. An unknown id threw a `TypeError` and returned `500` instead of `404`.

```diff
         const finddata=await User.findById(getcurrentuser)
-        console.log("user found",finddata.name)
         if(!finddata){
             return res.status(404).json({message:"user not found"})
         }
+        console.log("user found",finddata.name)
```

## 4. Auth errors returned an HTML 500 page

**File:** `index.js`

**Problem:** `authcontroller.protect` passes errors to `next(err)` with a `statusCode` of 401. The app had no error-handling middleware, so Express's default handler returned an HTML page and ignored the status code.

```diff
 app.use("/api/user",userrouter)
+
+// global error handler: errors passed to next(err) (e.g. from authcontroller.protect) come here
+app.use((err,req,res,next)=>{
+    console.error(err)
+    return res.status(err.statusCode || 500).json({message:err.message || "server error"})
+})
```

A missing or bad token now returns `401` with a JSON `message`.

## 5. `POST /api/user/create` accepted any field

**File:** `controllers/user.js`

**Problem:** `User.create(req.body)` saved whatever the client sent. A client could create a user with pre-filled `hikes`, `follower`, `following` or `posts`.

```diff
-        const adduser = await User.create(req.body)
+        // only accept profile fields; relations (hikes, follower, following, posts) are managed by their own routes
+        const { name, email, password, number, experience } = req.body
+        const adduser = await User.create({ name, email, password, number, experience })
```

## 6. Booking the same hike twice created duplicates

**File:** `controllers/user.js` (`edithikearray`)

**Problem:** `$addToSet` compares whole subdocuments. `{hike: X, booked: false}` and `{hike: X, booked: true}` count as different, so calling the route again with new flags added a second entry for the same hike.

**Change:** If the hike is already in the user's `hikes`, the route updates only the `booked` and `paid` flags that were sent, using the positional `$` operator. Otherwise it pushes a new entry as before. The `Hike.peoplecoming` update is unchanged.

```js
const alreadyadded = finduserid.hikes.some(h => h.hike.toString() === hikeid)

if (alreadyadded) {
    // $set "hikes.$.booked" / "hikes.$.paid" for the matching entry
} else {
    // $push a new { hike, booked, paid } entry
}
```

## 7. Smaller fixes

| File | Change |
|---|---|
| `controllers/user.js` | Removed the duplicate `hikecompleted` from `module.exports`. |
| `controllers/user.js` | `hikecompleted` now returns `404 "hike is not in this user's hikes"` when the user never booked that hike. Before, it returned `200` with `data: null`. |
| `controllers/user.js` | Missing params or body fields now return `400`, not `500`, in `specificuser`, `doapost`, `getallpost`, `hikecompleted`, `editpost` and `deleteapost`. |
| `controllers/authcontroller.js` | `login` no longer destructures the unused `name` and `number`. |
| `package.json` | Added `"start": "node index.js"` and `"dev": "node --watch index.js"`. |

## Checked and not changed

**Query injection in `gethike`:** The scan flagged `Hike.find(req.query)` as open to operator injection (for example `?name[$ne]=x`). Express 5's default query parser does not nest keys, so `$ne` arrives as part of a literal field name and is never treated as an operator. No change was made. If the query parser is ever switched to `extended`, this needs a field whitelist.

## Verification

The app ran against the Atlas database with read-only requests. The "After" column is the observed response. The "Before" column is worked out from the old code, not observed.

| Request | Before | After |
|---|---|---|
| `GET /api/hike/specifichike/<unknown id>` | 200, `null` | 404 `hike not found` |
| `GET /api/user/getallpost/<unknown id>` | 500 | 404 `user not found` |
| `GET /api/hike/gethikedata` (no token) | 500 HTML | 401 JSON |
| `GET /api/hike/gethikedata` (bad token) | 500 HTML | 401 JSON |
| `PATCH /api/user/edituserexp/<unknown id>` | 202, `null` | 404 `user does not exist` |
| `PATCH /api/user/hikecompleted/<id>` (no `hikeid`) | 500 | 400 `param missing` |

Fixes 5 and 6 write to the database, so they were not run against Atlas. Test them with Postman or against a local database.

## Still open

- ~~Only `GET /api/hike/gethikedata` uses `protect`.~~ Fixed: see "Route protection" below. Hike routes `create` and `specifichike` are still public.
- An invalid ObjectId (for example `/find/abc`) still returns `500` from a `CastError`. Mapping `CastError` to `400` in the error handler would fix this.

## Route protection for user routes

**Files:** `controllers/authcontroller.js`, `routes/user.js`

**Problem:** Every user route except `gethikedata` was open. Any caller could read or change any user's data by putting that user's id in the URL.

**Change:** A new `restrictToSelf` middleware returns `403` unless the `:id` in the URL matches the logged-in user (`req.user.id`). It runs after `protect`. URLs are unchanged.

| Route | Access |
|---|---|
| `POST /create`, `/signup`, `/login` | Public |
| `GET /find/:id`, `/findsimilaruser/:id`, `/findfollowerof/:id`, `/getallpost/:id` | Logged in (`protect`) |
| `PATCH /edithike/:id`, `/increasefollowingof/:id`, `/doapost/:id`, `/hikecompleted/:id`, `/editpost/:id`, `/deletepost/:id`, `/edituserexp/:id` | Logged in, own account only (`protect`, `restrictToSelf`) |

Clients must now send `Authorization: Bearer <token>` (from `/signup` or `/login`) on every protected route.

**Verified:** No token returns `401`. A valid token can read any profile (`200`). A write to another user's id returns `403`, and the database is not touched.

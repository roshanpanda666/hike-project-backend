# Similar-user search

`GET /api/users/:id/similar?limit=10&page=1` (requires login)

Returns other users ranked by how similar they are to user `:id`, with the reasons for each match. When nobody is similar yet, it returns popular hikers instead and says so in `basis`.

## What changed

| Before | After |
|---|---|
| Any user sharing at least one hike, in no order | Ranked by a score from five signals |
| Only exact shared hikes counted | Also matches users whose hikes have the same location, difficulty, terrain or type, compared case-insensitively |
| Empty list for new users | Falls back to popular hikers (`basis: "popular"`) |
| Included people the user already follows | Excludes the user and everyone they follow |
| Returned whole user documents, including email and phone | Returns only `_id`, `name`, `experience`, `score`, `reasons` |
| No limit | `limit` (1–50, default 10) and `page` (default 1) |
| 3 queries, full collection scan | 3 small queries, and the main one is a single aggregation that uses indexes |

## Scoring

The weights live in `WEIGHTS` in `services/similarity.js`.

| Signal | Points |
|---|---|
| Hike both users completed | 5 each |
| Hike both users have, not completed together | 3 each |
| Same location, difficulty, terrain or hike type, from hikes that are not shared | 1 per matching value |
| Someone the user follows also follows the candidate | 2 each |
| Same experience level | 1 |

**Who can appear:** a candidate must have a shared hike, a similar hike, or a mutual follow. A matching experience level alone does not make someone a candidate, otherwise every user at the same level would be suggested.

**No double counting:** attributes are counted only from hikes that are not shared, so a shared hike does not also score for its location.

**Text matching:** hike fields are free text, so values are lowercased and trimmed before comparing (`"Moderate"` = `"moderate"`). Terrain is split into words on `/`, so `"Rocky / Forest"` and `"Rocky/ice / Forest"` match on `rocky` and `forest`. Values in `reasons` are returned in this normalised form.

**Fallback:** if the user has no hikes and follows nobody, or every match is someone they already follow, the endpoint returns popular hikers. They are ranked by follower count, then hike count, then same experience level. These results have `score: 0` and `reasons: { popular: true, followers, hikes, sameExperience }`.

**Old data:** some ids in the database were stored as strings instead of ObjectIds. The search accepts both forms. `scripts/repair-references.js` fixes the stored data (see below).

## Response

```json
{
  "message": "similar users found",
  "basis": "similar",
  "data": [
    {
      "_id": "...", "name": "A", "experience": "Intermediate", "score": 9,
      "reasons": {
        "sharedHikes": 2, "hikedTogether": 1,
        "sameLocations": [], "sameDifficulties": [], "sameTerrains": [], "sameHikeTypes": [],
        "mutualFollows": 0, "sameExperience": true
      }
    }
  ],
  "count": 1, "total": 4, "page": 1, "limit": 10
}
```

`basis` is `"similar"` or `"popular"`. The frontend can show "Suggested for you" or "Popular hikers" based on it, and turn `reasons` into text such as "You hiked 1 trail together" or "Also hikes in the Alps".

## Files

- `services/similarity.js` (new) builds the user's profile and runs the ranking aggregation.
- `controllers/users.js`: `getSimilarUsers` validates `limit` and `page`, then calls the service.
- `model/user.js` adds indexes on `hikes.hike` and `follower`. Mongoose creates them on server start; they now exist on Atlas.
- `scripts/repair-references.js` (new) repairs reference data. See below.

## Data repair script

```
node scripts/repair-references.js           # dry run: reports only
node scripts/repair-references.js --apply   # writes, after saving a backup to backups/
```

It does four things:

1. Converts ids stored as strings to ObjectIds.
2. Removes references to deleted users or hikes.
3. Makes follows two-sided.
4. Rebuilds each hike's `peoplecoming` from users' `hikes` lists. `user.hikes` is treated as the source of truth, because it holds the booked/paid/completed flags.

It also lists users without a password, but does not change them.

**Run on Atlas on 2026-12-03:**

- **User U:** a `following` entry was a string; it is now an ObjectId.
- **User R:** U was added to `follower`, completing a half-saved follow.
- **Stale `peoplecoming` entries removed:** 5 entries across 3 users who had not booked those hikes.

The old values are saved in `backups/repair-references-2026-12-03T14-57-26-827Z.json`. The `backups/` folder is gitignored. A second run reports nothing to repair.

**Still open:** some older users have no password and cannot log in. They were created by the old `/api/user/create`. The script lists them when it runs.

## Safety

Hike fields are user input. Values such as a location of `"$email"` are passed with `$literal`, so MongoDB treats them as plain strings and never as field paths.

## Limits

- Matching ignores case and spacing, but not spelling. `"treaking"` does not match `"trekking"`, and `"shimla"` does not match `"himachal pradesh"`. Fixed choices for difficulty and hike type in the hike schema would fix most of this.
- Scores are computed on every request. That is fine for thousands of users. At much larger scale, precompute the scores in the background.

## Verification

**Atlas (real data):**

- `GET /api/users/:id/similar` was called over HTTP for 5 users, and the service ran for all 11.
- Two users who share no hike now match each other on terrain (`rocky`, `forest`) that exact matching missed. Their score went from 4 to 6.
- A user whose follow was stored as a string id now gets a suggestion that was invisible before.
- The 6 users with no activity, plus 2 users who already follow everyone related to them, get popular hikers.
- No response contained an email, phone number or password. Each request took about 200–380 ms, mostly network time to Atlas.

**Local:**

An 18-check test ran against a seeded local database (`hike_sim`, dropped afterwards) whose users have a known expected ranking. Besides the checks below, it also covered the popular fallback, ids stored as strings, and case, spacing and terrain-word matching.

- **Ranking and scores:** the expected order and scores came back: A = 9, B = 3, D = 2, C = 1.
- **Exclusions:** the user, followed users, unrelated users, and users who only share an experience level were all left out.
- **Response fields:** `reasons` was correct, and no email or password appeared in the response.
- **Pagination:** it worked as expected.
- **Bad input:** `limit` and `page` values that are not allowed returned `400`.
- **Empty case:** a user with no hikes and no follows got popular hikers (`basis: "popular"`), never themselves.
- **Index:** the query plan showed the `hikes.hike_1` index in use.

The 54-request API suite from the cleanup was run again and still passes.

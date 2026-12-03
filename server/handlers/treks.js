import ExternalTrek from '../models/externalTrek.js'
import { HttpError } from '../http.js'

// user text becomes a literal regex, never a pattern
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// MongoDB rejects regexes containing a null byte; such input can never match anyway
const clean = (text) => text.replace(/\0/g, '')
const exactly = (text) => new RegExp(`^${escapeRegex(text.trim())}$`, 'i')

// sorts treks without any upcoming date after the ones that have one
const FAR_FUTURE = new Date(8.64e15)

function parseLimit(value) {
  if (value === undefined || value === '') return 50
  const limit = Number(value)
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new HttpError(400, 'limit must be a whole number from 1 to 100')
  return limit
}

// GET /api/treks?region=...&difficulty=...&q=...&limit=...   treks listed by trekking operators
export async function listTreks({ query = {} }) {
  const { region, difficulty, q } = query
  const limit = parseLimit(query.limit)

  const match = { active: true }
  if (typeof region === 'string' && clean(region).trim()) match.region = exactly(clean(region))
  if (typeof difficulty === 'string' && clean(difficulty).trim()) match.difficulty = exactly(clean(difficulty))
  if (typeof q === 'string' && q.trim()) {
    const text = new RegExp(escapeRegex(clean(q).trim().slice(0, 100)), 'i')
    match.$or = [{ name: text }, { location: text }]
  }

  // only batches that have not started yet count; computed per request so old dates drop off
  const now = new Date()
  const data = await ExternalTrek.aggregate([
    { $match: match },
    { $addFields: { batches: { $filter: { input: '$batches', cond: { $gte: ['$$this.start', now] } } } } },
    { $addFields: { nextDate: { $min: '$batches.start' } } },
    { $addFields: { sortDate: { $ifNull: ['$nextDate', FAR_FUTURE] } } },
    { $sort: { sortDate: 1, name: 1 } },
    { $limit: limit },
    { $project: { sortDate: 0, __v: 0 } },
  ])
  return [200, { message: 'treks found', data, count: data.length }]
}

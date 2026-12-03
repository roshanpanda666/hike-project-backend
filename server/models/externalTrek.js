import mongoose from 'mongoose'

// A trek listed on a trekking operator's own website, filled by scripts/scrape-treks.mjs.
// Only the facts needed to list it and send people to the operator: no images, no copied pages.
const externalTrekSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  operator: { type: String, required: true, trim: true }, // e.g. 'Indiahikes'
  operatorSite: { type: String, required: true }, // e.g. 'https://indiahikes.com'
  url: { type: String, required: true }, // the operator's own trek page
  source: { type: String, required: true }, // scraper module name, e.g. 'indiahikes'
  region: { type: String, trim: true, default: '' }, // state or region, e.g. 'Uttarakhand'
  location: { type: String, trim: true, default: '' }, // base village or start point
  durationDays: { type: Number, min: 1 },
  difficulty: { type: String, trim: true, default: '' },
  maxAltitudeM: { type: Number, min: 0 }, // metres, converted from feet where the site lists feet
  price: { type: Number, min: 0 },
  currency: { type: String, trim: true, default: '' },
  // batch dates as listed by the operator (UTC midnight, sorted by start)
  batches: [{
    _id: false,
    start: { type: Date, required: true },
    end: Date,
    status: { type: String, default: '' }, // e.g. 'open', 'full', as the operator labels it
  }],
  contactEmail: { type: String, trim: true, default: '' }, // only if publicly listed on the site
  description: { type: String, trim: true, maxlength: 200, default: '' },
  scrapedAt: { type: Date, default: Date.now },
  active: { type: Boolean, default: true }, // false once the operator no longer lists it
})

externalTrekSchema.index({ url: 1 }, { unique: true })
externalTrekSchema.index({ active: 1, source: 1 })

// reuse the compiled model after a hot reload
export default mongoose.models.externaltreks || mongoose.model('externaltreks', externalTrekSchema)

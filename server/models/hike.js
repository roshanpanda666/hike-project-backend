import mongoose from 'mongoose'

const hikeSchema = new mongoose.Schema({
  name: String,
  startdate: Date,
  enddate: Date,
  difficulty: String,
  location: String,
  instructor: String,
  terrain: String,
  hiketype: String,
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'users' }, // who may edit or delete it (plus admins)
  peoplecoming: [{ type: mongoose.Schema.Types.ObjectId, ref: 'users', default: [] }],
  // photos uploaded by people on this hike
  photos: [{
    url: { type: String, required: true }, // public path, e.g. /uploads/hikes/<uuid>.jpg
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'users', required: true },
    caption: { type: String, trim: true, maxlength: 200, default: '' },
    createdAt: { type: Date, default: Date.now },
  }],
})

// reuse the compiled model after a hot reload
export default mongoose.models.hikes || mongoose.model('hikes', hikeSchema)

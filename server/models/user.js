import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true, select: false }, // never returned; login uses .select('+password')
    number: { type: Number, required: true },
    hikes: [
      {
        hike: { type: mongoose.Schema.Types.ObjectId, ref: 'hikes', required: true },
        booked: { type: Boolean, default: false },
        paid: { type: Boolean, default: false },
        completed: { type: Boolean, default: false },
      },
      { _id: false },
    ],
    avatar: { type: String, default: '' }, // public path, e.g. /uploads/avatars/<uuid>.jpg
    bio: { type: String, trim: true, maxlength: 300, default: '' },
    homeLocation: { type: String, trim: true, maxlength: 100, default: '' },
    experience: { type: String, enum: ['Beginner', 'Intermediate', 'Advanced', 'Expert'], default: 'Beginner' },
    follower: [{ type: mongoose.Schema.Types.ObjectId, ref: 'users' }],
    following: [{ type: mongoose.Schema.Types.ObjectId, ref: 'users' }],
    posts: [{ content: { type: String, required: true } }], // each post gets its own _id
    tokenVersion: { type: Number, default: 0 }, // bumped on logout to revoke older login tokens (server/auth.js)
  },
  {
    timestamps: true,
    toJSON: {
      // a freshly created user (signup) still holds the hash in memory; strip it from responses
      transform: (doc, ret) => {
        delete ret.password
        delete ret.tokenVersion
        return ret
      },
    },
  },
)

userSchema.pre('save', async function () {
  if (!this.isModified('password')) return
  this.password = await bcrypt.hash(this.password, await bcrypt.genSalt(10))
})

userSchema.methods.comparePassword = function (candidate) {
  return bcrypt.compare(candidate, this.password)
}

// indexes for similar-user search: find users by hike, and by who follows them
userSchema.index({ 'hikes.hike': 1 })
userSchema.index({ follower: 1 })

export default mongoose.models.users || mongoose.model('users', userSchema)

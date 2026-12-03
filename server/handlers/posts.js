import User from '../models/user.js'
import { HttpError } from '../http.js'

// GET /api/users/:id/posts
export async function getPosts({ params }) {
  const user = await User.findById(params.id).select('posts')
  if (!user) throw new HttpError(404, 'user not found')
  return [200, { message: 'posts found', data: user.posts }]
}

// POST /api/users/:id/posts   body: { content }
export async function createPost({ params, body }) {
  if (!body.content) throw new HttpError(400, 'content is required')
  const user = await User.findByIdAndUpdate(params.id, { $push: { posts: { content: body.content } } }, { returnDocument: 'after', runValidators: true })
  if (!user) throw new HttpError(404, 'user not found')
  return [201, { message: 'post created', data: user.posts.at(-1) }]
}

// PATCH /api/users/:id/posts/:postId   body: { content }
export async function updatePost({ params, body }) {
  if (!body.content) throw new HttpError(400, 'content is required')
  const user = await User.findOneAndUpdate(
    { _id: params.id, 'posts._id': params.postId },
    { $set: { 'posts.$.content': body.content } },
    { returnDocument: 'after', runValidators: true },
  )
  if (!user) throw new HttpError(404, 'post not found')
  return [200, { message: 'post updated', data: user.posts.id(params.postId) }]
}

// DELETE /api/users/:id/posts/:postId
export async function deletePost({ params }) {
  const user = await User.findOneAndUpdate({ _id: params.id, 'posts._id': params.postId }, { $pull: { posts: { _id: params.postId } } })
  if (!user) throw new HttpError(404, 'post not found')
  return [200, { message: 'post deleted' }]
}

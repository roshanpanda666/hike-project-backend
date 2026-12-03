'use client'

import { useActionState, useEffect, useState } from 'react'
import { LuCamera, LuTrash2 } from 'react-icons/lu'
import { uploadAvatar, removeAvatar } from '@/app/actions/profile'
import Avatar from '@/components/Avatar'

const MAX_BYTES = 5 * 1024 * 1024

export default function AvatarForm({ user }) {
  const [preview, setPreview] = useState(null)
  const [clientError, setClientError] = useState(null)
  const [removeState, removeAction, removing] = useActionState(removeAvatar, { error: null })
  // upload, then drop the preview so the saved photo shows
  const [state, action, pending] = useActionState(async (prev, formData) => {
    const result = await uploadAvatar(prev, formData)
    if (result?.ok) setPreview(null)
    return result
  }, { error: null })
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview])

  function onPick(e) {
    const file = e.target.files?.[0]
    setClientError(null)
    if (!file) return setPreview(null)
    if (file.size > MAX_BYTES) {
      e.target.value = ''
      setPreview(null)
      return setClientError('Image is too large (max 5 MB).')
    }
    setPreview(URL.createObjectURL(file))
  }

  const error = clientError || state?.error || removeState?.error

  return (
    <div className="flex flex-wrap items-center gap-5">
      {preview ? (
        // eslint-disable-next-line @next/next/no-img-element -- local preview of the chosen file
        <img src={preview} alt="New profile photo" className="size-24 rounded-full object-cover ring-4 ring-brand-100" />
      ) : (
        <Avatar user={user} size="xl" className="!size-24 !text-3xl" />
      )}
      <div className="space-y-2">
        <form action={action} className="flex flex-wrap items-center gap-2">
          <label className="btn-secondary cursor-pointer">
            <LuCamera className="size-4" /> {user.avatar ? 'Change photo' : 'Upload photo'}
            <input type="file" name="photo" accept="image/jpeg,image/png,image/webp,image/gif" onChange={onPick} className="sr-only" />
          </label>
          {preview && <button className="btn-primary" disabled={pending}>{pending ? 'Saving…' : 'Save photo'}</button>}
        </form>
        {user.avatar && !preview && (
          <form action={removeAction}>
            <button className="btn-ghost px-3 py-1.5 text-red-600 hover:bg-red-50 hover:text-red-700" disabled={removing}>
              <LuTrash2 className="size-4" /> Remove photo
            </button>
          </form>
        )}
        <p className="text-xs text-stone-500">JPEG, PNG, WebP or GIF, up to 5 MB.</p>
        {error && <p className="text-xs text-red-600" role="alert">{error}</p>}
      </div>
    </div>
  )
}

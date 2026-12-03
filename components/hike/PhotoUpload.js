'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import { LuImagePlus } from 'react-icons/lu'

const MAX_BYTES = 5 * 1024 * 1024

// Pick a photo, preview it, add a caption, upload. `action` is uploadHikePhoto bound to the hike id.
export default function PhotoUpload({ action }) {
  const [preview, setPreview] = useState(null)
  const [clientError, setClientError] = useState(null)
  const form = useRef(null)

  // run the upload, then clear the form if it worked
  const [state, formAction, pending] = useActionState(async (prev, formData) => {
    const result = await action(prev, formData)
    if (result?.ok) {
      form.current?.reset()
      setPreview(null)
    }
    return result
  }, { error: null })

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview])

  function onPick(e) {
    const file = e.target.files?.[0]
    setClientError(null)
    if (!file) return setPreview(null)
    if (file.size > MAX_BYTES) {
      setClientError('Image is too large (max 5 MB).')
      e.target.value = ''
      return setPreview(null)
    }
    setPreview(URL.createObjectURL(file))
  }

  return (
    <form ref={form} action={formAction} className="flex flex-col gap-3 rounded-3xl border border-dashed border-stone-300 bg-surface/60 p-4 sm:flex-row sm:items-center">
      <label className="group relative flex h-24 w-full shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-2xl bg-stone-100 text-sm text-stone-500 transition hover:bg-stone-200 sm:w-32">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- local preview of the chosen file
          <img src={preview} alt="Selected photo" className="h-full w-full object-cover"
            onError={() => { setPreview(null); setClientError('That file is not a valid image.') }} />
        ) : (
          <span className="flex flex-col items-center gap-1"><LuImagePlus className="size-6" /> Photo</span>
        )}
        <input type="file" name="photo" accept="image/jpeg,image/png,image/webp,image/gif" onChange={onPick} className="sr-only" required />
      </label>
      <div className="flex-1">
        <label htmlFor="caption" className="sr-only">Caption</label>
        <input id="caption" name="caption" maxLength={200} placeholder="Add a caption (optional)" className="input" />
        {(clientError || state?.error) && <p className="mt-1 text-xs text-red-600" role="alert">{clientError || state.error}</p>}
      </div>
      <button className="btn-primary" disabled={pending || !preview}>{pending ? 'Uploading…' : 'Upload'}</button>
    </form>
  )
}

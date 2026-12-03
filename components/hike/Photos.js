import Avatar from '@/components/Avatar'
import ActionButton from '@/components/ActionButton'
import PhotoUpload from '@/components/hike/PhotoUpload'
import { uploadHikePhoto, deleteHikePhoto } from '@/app/actions/profile'
import { LuTrash2 } from 'react-icons/lu'

export default function Photos({ hike, me, canUpload }) {
  const photos = [...(hike.photos || [])].reverse() // newest first

  return (
    <section>
      <div className="mb-4 flex items-baseline justify-between">
        <h2 className="text-xl font-semibold tracking-tight">Photos</h2>
        <span className="text-sm text-stone-500">{photos.length}</span>
      </div>

      {canUpload ? (
        <div className="mb-5"><PhotoUpload action={uploadHikePhoto.bind(null, hike._id)} /></div>
      ) : (
        <p className="mb-5 text-sm text-stone-500">Book this hike to share your photos.</p>
      )}

      {photos.length === 0 ? (
        <p className="rounded-3xl bg-stone-100/70 p-8 text-center text-sm text-stone-500">No photos yet.</p>
      ) : (
        <ul className="columns-2 gap-4 sm:columns-3 [&>li]:mb-4">
          {photos.map((p) => (
            <li key={p._id} className="group relative break-inside-avoid overflow-hidden rounded-2xl bg-stone-100">
              <a href={p.url} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element -- uploads come from the backend through a rewrite */}
                <img src={p.url} alt={p.caption || `Photo by ${p.user?.name || 'a hiker'}`} loading="lazy" className="w-full transition duration-500 group-hover:scale-[1.03]" />
              </a>
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-3 pt-10 text-white">
                {p.caption && <p className="text-sm font-medium">{p.caption}</p>}
                <p className="mt-1 flex items-center gap-1.5 text-xs text-white/80">
                  <Avatar user={p.user} size="xs" className="ring-0" /> {p.user?.name || 'Hiker'}
                </p>
              </div>
              {p.user?._id === me._id && (
                <div className="absolute right-2 top-2 transition [@media(hover:hover)]:opacity-0 group-hover:opacity-100 focus-within:opacity-100">
                  <ActionButton action={deleteHikePhoto.bind(null, hike._id, p._id)} className="btn bg-black/60 px-3 py-1 text-xs text-white backdrop-blur hover:bg-black/80" pendingText="…">
                    <LuTrash2 className="size-3.5" /> Delete
                  </ActionButton>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

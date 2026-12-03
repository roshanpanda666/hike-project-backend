import Link from 'next/link'
import { LuArrowLeft } from 'react-icons/lu'
import { requireUser } from '@/lib/dal'
import Page from '@/components/Page'
import AvatarForm from '@/components/AvatarForm'
import ProfileForm from '@/components/ProfileForm'

export const metadata = { title: 'Edit profile' }

export default async function EditProfilePage() {
  const me = await requireUser()
  // client components get only what they show, not email, phone or follow lists
  const user = { _id: me._id, name: me.name, avatar: me.avatar, bio: me.bio, homeLocation: me.homeLocation, experience: me.experience }
  return (
    <Page className="max-w-2xl space-y-6">
      <Link href="/profile" className="inline-flex items-center gap-1 text-sm font-medium text-stone-500 hover:text-ink">
        <LuArrowLeft className="size-4" /> Back to profile
      </Link>
      <h1 className="text-3xl font-bold tracking-tight">Edit profile</h1>
      <section className="card">
        <h2 className="mb-4 font-semibold">Profile photo</h2>
        <AvatarForm user={user} />
      </section>
      <section className="card">
        <h2 className="mb-4 font-semibold">Details</h2>
        <ProfileForm user={user} />
      </section>
    </Page>
  )
}

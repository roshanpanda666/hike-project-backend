'use client'

import { useActionState, useState } from 'react'
import { updateProfile } from '@/app/actions/profile'

const LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'Expert']

export default function ProfileForm({ user }) {
  const [state, action, pending] = useActionState(updateProfile, undefined)
  const f = state?.fields || user
  const [bioLength, setBioLength] = useState((f.bio || '').length)

  return (
    <form action={action} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="name" className="label">Name</label>
          <input id="name" name="name" required maxLength={80} defaultValue={f.name} className="input" />
        </div>
        <div>
          <label htmlFor="homeLocation" className="label">Home location</label>
          <input id="homeLocation" name="homeLocation" maxLength={100} placeholder="e.g. Pune, India" defaultValue={f.homeLocation} className="input" />
        </div>
      </div>
      <div>
        <label htmlFor="experience" className="label">Hiking experience</label>
        <select id="experience" name="experience" defaultValue={f.experience || 'Beginner'} className="input">
          {LEVELS.map((l) => <option key={l}>{l}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="bio" className="label">About you</label>
        <textarea id="bio" name="bio" rows={4} maxLength={300} defaultValue={f.bio}
          onChange={(e) => setBioLength(e.target.value.length)}
          placeholder="What kind of hikes do you love?" className="input resize-y" />
        <p className="mt-1 text-right text-xs text-stone-400">{bioLength}/300</p>
      </div>
      {state?.error && <p className="text-sm text-red-600" role="alert">{state.error}</p>}
      <button className="btn-primary" disabled={pending}>{pending ? 'Saving…' : 'Save profile'}</button>
    </form>
  )
}

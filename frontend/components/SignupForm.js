'use client'

import { useActionState } from 'react'
import { signup } from '@/app/actions/auth'

const LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'Expert']

export default function SignupForm() {
  const [state, action, pending] = useActionState(signup, undefined)
  const f = state?.fields || {}

  return (
    <form action={action} className="space-y-4">
      <div>
        <label htmlFor="name" className="label">Name</label>
        <input id="name" name="name" autoComplete="name" required defaultValue={f.name} className="input" />
      </div>
      <div>
        <label htmlFor="email" className="label">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required defaultValue={f.email} className="input" />
      </div>
      <div>
        <label htmlFor="number" className="label">Phone number</label>
        <input id="number" name="number" type="tel" inputMode="numeric" autoComplete="tel" required
          defaultValue={f.number} className="input" />
      </div>
      <div>
        <label htmlFor="experience" className="label">Hiking experience</label>
        <select id="experience" name="experience" defaultValue={f.experience || 'Beginner'} className="input">
          {LEVELS.map((l) => <option key={l}>{l}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="password" className="label">Password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required className="input" />
        <p className="mt-1 text-xs text-stone-500">At least 8 characters.</p>
      </div>
      {state?.error && <p className="text-sm text-red-600" role="alert">{state.error}</p>}
      <button className="btn-primary w-full" disabled={pending}>
        {pending ? 'Creating account…' : 'Create account'}
      </button>
    </form>
  )
}

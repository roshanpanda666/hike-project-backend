'use client'

import { useActionState } from 'react'

// A button that runs a server action and shows its error, if any.
// `action` is a server action already bound to its arguments, returning { error }.
export default function ActionButton({ action, children, pendingText, className = 'btn-primary' }) {
  const [state, formAction, pending] = useActionState(action, { error: null })

  return (
    <form action={formAction}>
      <button className={className} disabled={pending}>
        {pending ? pendingText || 'Saving…' : children}
      </button>
      {state?.error && <p className="mt-1 text-xs text-red-600">{state.error}</p>}
    </form>
  )
}

import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/dal'
import SignupForm from '@/components/SignupForm'
import AuthShell, { AuthLink } from '@/components/AuthShell'

export const metadata = { title: 'Sign up' }

export default async function SignupPage() {
  if (await getCurrentUser()) redirect('/hikes')

  return (
    <AuthShell title="Join the trail" subtitle="Create your account in a minute."
      footer={<>Already have an account? <AuthLink href="/login">Log in</AuthLink></>}>
      <SignupForm />
    </AuthShell>
  )
}

import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/dal'
import LoginForm from '@/components/LoginForm'
import AuthShell, { AuthLink } from '@/components/AuthShell'

export const metadata = { title: 'Log in' }

export default async function LoginPage() {
  if (await getCurrentUser()) redirect('/hikes')

  return (
    <AuthShell title="Welcome back" subtitle="Log in to see your hikes and people."
      footer={<>New here? <AuthLink href="/signup">Create an account</AuthLink></>}>
      <LoginForm />
    </AuthShell>
  )
}

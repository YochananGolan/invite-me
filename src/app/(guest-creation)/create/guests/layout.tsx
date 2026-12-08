import { redirect } from 'next/navigation'
import { getServerAuthState } from '@/lib/routing/server-auth-state'
import { ROUTES } from '@/components/shell/nav-items'

export default async function GuestCreationLayout({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = await getServerAuthState()
  if (!isAuthenticated) redirect(ROUTES.home)
  return children
}

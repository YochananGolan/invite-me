import { redirect } from 'next/navigation'

import { getServerAuthState } from '@/lib/routing/server-auth-state'
import { GUARD_REDIRECT_TARGET } from '@/lib/routing/public-paths'

export default async function GuestCreationLayout({
  children,
}: {
  children: React.ReactNode
}): Promise<React.JSX.Element> {
  const { isAuthenticated } = await getServerAuthState()
  if (!isAuthenticated) redirect(GUARD_REDIRECT_TARGET)
  return <>{children}</>
}

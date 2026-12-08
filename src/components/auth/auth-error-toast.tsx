'use client'

import * as React from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'

import { he } from '@/i18n/he'
import { useToast } from '@/hooks/use-toast'

/**
 * AuthErrorToast — surfaces a failed OAuth sign-in on the landing page.
 *
 * The `/auth/callback` route redirects to `/?authError=1` when the OAuth code
 * exchange fails or the provider returns a non-cancel error (a deliberate user
 * cancel, `access_denied`, is sent home WITHOUT this flag, so no toast fires).
 * This client component reads that flag once, shows an error toast via the
 * single app-wide <Toaster/>, and strips the param from the URL so a refresh or
 * back-nav does not re-trigger it.
 *
 * Renders nothing; it is mounted once on the landing page.
 */
export function AuthErrorToast(): null {
  const params = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const toast = useToast()
  // Guard against double-firing under React Strict Mode's dev double-invoke.
  const firedRef = React.useRef(false)

  React.useEffect(() => {
    if (firedRef.current) return
    if (params?.get('authError') !== '1') return

    firedRef.current = true
    toast.error(he.auth.screens.callbackError)

    // Strip ?authError from the URL (keep any other params) so a refresh or
    // back-navigation does not re-show the toast.
    const next = new URLSearchParams(params?.toString() ?? '')
    next.delete('authError')
    const query = next.toString()
    const base = pathname ?? '/'
    router.replace(query ? `${base}?${query}` : base)
  }, [params, router, pathname, toast])

  return null
}

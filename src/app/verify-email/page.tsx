'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'

import { he } from '@/i18n/he'
import { useAuth } from '@/services/auth/use-auth'
import { AuthStatus } from '@/services/auth/auth-state'

/**
 * `/verify-email` — the magic-link receiver (legacy parity, report step 1).
 *
 * The Supabase signup/sign-in magic link redirects here
 * (`emailRedirectTo = ${origin}/verify-email?type=...`, see auth-store.ts). The
 * single auth authority (`useAuth` → auth-store) already settles the session on
 * mount: subscribing wires `onAuthStateChange` + `getSession`, so when the link
 * fragment carries a session the store transitions to `signedIn`. This page is
 * a thin presenter over that state — it does NOT touch the Supabase client
 * directly (strict data flow) and writes NO localStorage identity (unlike the
 * legacy page); the Supabase session stays the only source of truth.
 *
 * Flow:
 *  - while the store is `initialising`/`authenticating` → show the settling copy.
 *  - once `signedIn` → brief success copy, then route to `/dashboard`.
 *  - if the session never settles within a grace window (bad/expired link) →
 *    show the error copy with a link home.
 */
const DASHBOARD_PATH = '/dashboard'

/** Grace window before we treat an unsettled session as a failed link (ms). */
const SETTLE_TIMEOUT_MS = 8000

const t = he.auth.verifyEmailPage

export default function VerifyEmailPage(): React.JSX.Element {
  const router = useRouter()
  const { status } = useAuth()
  const [timedOut, setTimedOut] = React.useState(false)

  // Once the store resolves to signedIn, hand off to the dashboard. Using the
  // store status (not a raw Supabase read) keeps the single auth authority.
  React.useEffect(() => {
    if (status === AuthStatus.SignedIn) {
      router.replace(DASHBOARD_PATH)
    }
  }, [status, router])

  // Fail safe: if the link is invalid/expired the session never settles, so
  // after a grace window surface the error state instead of spinning forever.
  React.useEffect(() => {
    if (status === AuthStatus.SignedIn) return
    const timer = window.setTimeout(() => setTimedOut(true), SETTLE_TIMEOUT_MS)
    return () => window.clearTimeout(timer)
  }, [status])

  const isSignedIn = status === AuthStatus.SignedIn
  const isError = !isSignedIn && (timedOut || status === AuthStatus.Error)

  const message = isSignedIn ? t.success : isError ? t.error : t.settling

  return (
    <main dir="rtl" className="flex min-h-screen flex-col items-center justify-center gap-6 px-6">
      <p role="status" aria-live="polite" className="text-lg text-neutral-900">
        {message}
      </p>

      {isError ? (
        <a href="/" className="text-base text-primary underline">
          {t.backToHome}
        </a>
      ) : null}
    </main>
  )
}

'use client'

import * as React from 'react'
import { useSearchParams } from 'next/navigation'

import { AuthModal } from '@/components/auth/auth-modal'
import { AuthDesktopChrome } from '@/components/auth/auth-desktop-chrome'
import { AuthMobileChrome } from '@/components/auth/auth-mobile-chrome'
import { AuthStep, AuthTab } from '@/components/auth/auth-flow'

/**
 * Auth-screens PREVIEW page.
 *
 * Mounts the `AuthModal` open over the desktop/mobile stepper chrome so each of
 * the 8 Figma frames can be screenshotted. The `tab` and `step` query params
 * select which screen renders:
 *   ?tab=register|signIn & ?step=entry|otp|fullName
 * so Playwright can drive each state deterministically without reaching into
 * component internals.
 *
 * This is a visual QA surface only — NOT the real app entry, NOT guarded
 * (route guards are M1-08), and the modal's provider calls are stubbed (M1-07).
 */
function parseTab(raw: string | null): AuthTab {
  return raw === AuthTab.SignIn ? AuthTab.SignIn : AuthTab.Register
}

function parseStep(raw: string | null): AuthStep {
  if (raw === AuthStep.Otp) return AuthStep.Otp
  if (raw === AuthStep.FullName) return AuthStep.FullName
  return AuthStep.Entry
}

function AuthPreview(): React.JSX.Element {
  const params = useSearchParams()
  const tab = parseTab(params?.get('tab') ?? null)
  const step = parseStep(params?.get('step') ?? null)
  // Remount the modal when the requested screen changes so defaultTab/defaultStep
  // re-seed the internal state machine for the screenshot.
  const key = `${tab}-${step}`
  const [open, setOpen] = React.useState(true)

  return (
    <>
      {/* Desktop stepper background (md+). */}
      <div className="hidden md:block">
        <AuthDesktopChrome />
      </div>
      {/* Mobile stepper background (<md). */}
      <div className="md:hidden">
        <AuthMobileChrome />
      </div>

      <AuthModal key={key} open={open} onOpenChange={setOpen} defaultTab={tab} defaultStep={step} />
    </>
  )
}

export default function AuthPreviewPage(): React.JSX.Element {
  // useSearchParams requires a Suspense boundary during static generation.
  return (
    <React.Suspense fallback={null}>
      <AuthPreview />
    </React.Suspense>
  )
}

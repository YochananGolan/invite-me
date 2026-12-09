'use client'

import * as React from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { useRouter } from 'next/navigation'

import { Tabs } from '@/components/base/tabs'
import { BottomSheet } from '@/components/base/bottom-sheet'
import { useBreakpoint } from '@/hooks/use-breakpoint'
import { he } from '@/i18n/he'
import { useAuth } from '@/services/auth/use-auth'
import { AuthStep, AuthTab, isCompleteOtp, isValidFullName, isValidPhone } from './auth-flow'
import { AuthEntryPanel } from './auth-entry-panel'
import { OtpStep } from './otp-step'
import { FullNameStep } from './full-name-step'

/**
 * AuthModal — orchestrates the phone/Google/OTP/full-name auth flow (Figma
 * nodes 817-110052 / 821-110885 / 821-111062 / 821-111429 desktop and the
 * matching mobile frames).
 *
 * Owns the whole client-side state machine (tab, step, phone, otp, fullName,
 * loading, error) and drives the M1-07 stubs. It renders ONLY the step bodies
 * (`AuthEntryPanel` / `OtpStep` / `FullNameStep`); the surface is responsive:
 *   - desktop (md+): a centered chromeless modal over a `bg-black/30` backdrop.
 *     The auth design has no primitive header/divider (each step carries its
 *     own title), so the surface is built directly on the Radix Dialog
 *     primitive rather than the base `Dialog` (which forces a titled header).
 *   - mobile (<md): the Entry step is a full-screen panel; OTP and full-name
 *     rise as a `BottomSheet`, matching the Figma mobile frames.
 *
 * Provider calls are REAL and go through the single auth authority
 * (`services/auth/auth-store.ts` via `useAuth`): Google OAuth and phone SMS OTP
 * (`sendPhoneOtp` / `verifyPhoneOtp` / `completePhoneProfile`).
 * The modal owns only the client-side flow state.
 */
interface AuthModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Which tab opens first; defaults to register. */
  defaultTab?: AuthTab
  /**
   * Which step to open on. Defaults to Entry. Used by the preview route to
   * screenshot the OTP / full-name steps directly; the normal flow always
   * starts at Entry and advances through the state machine.
   */
  defaultStep?: AuthStep
  /** Safe in-app destination after OTP/profile or OAuth succeeds. */
  redirectTo?: string
}

const t = he.auth.screens

/** Where a completed sign-in/registration lands (same target as verify-email). */
const DASHBOARD_PATH = '/dashboard'

const authTabs = [
  // RTL: sign-in sits to the right of register visually; list order below
  // matches the Figma pair (register first, then sign-in).
  { label: t.register.tab, value: AuthTab.Register },
  { label: t.signIn.tab, value: AuthTab.SignIn },
]

export function AuthModal({
  open,
  onOpenChange,
  defaultTab = AuthTab.Register,
  defaultStep = AuthStep.Entry,
  redirectTo = DASHBOARD_PATH,
}: AuthModalProps): React.JSX.Element {
  // Same 768px boundary and SSR behaviour as before — useBreakpoint wraps the
  // identical useMediaQuery('(min-width: 768px)') call.
  const { isDesktop } = useBreakpoint()
  const auth = useAuth()
  const router = useRouter()

  const [tab, setTab] = React.useState<AuthTab>(defaultTab)
  const [step, setStep] = React.useState<AuthStep>(defaultStep)
  const [phone, setPhone] = React.useState('')
  const [otp, setOtp] = React.useState('')
  const [fullName, setFullName] = React.useState('')
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [error, setError] = React.useState<string>('')
  const [hasAcceptedTerms, setHasAcceptedTerms] = React.useState(false)

  function resetFlow(): void {
    setStep(AuthStep.Entry)
    setPhone('')
    setOtp('')
    setFullName('')
    setIsSubmitting(false)
    setError('')
    setHasAcceptedTerms(false)
  }

  function handleTabChange(next: string): void {
    setTab(next as AuthTab)
    resetFlow()
  }

  function close(): void {
    handleOpenChange(false)
  }

  /**
   * Finish a successful sign-in/registration: close the modal AND navigate to
   * the dashboard. The session is already set by the store, but the (protected)
   * guard is server-side and only re-runs on navigation — without this the user
   * stays on the public page and looks "not logged in" (same fix as logout).
   */
  function completeAndRedirect(): void {
    onOpenChange(false)
    router.replace(redirectTo)
    router.refresh()
  }

  function handleOpenChange(nextOpen: boolean): void {
    if (!nextOpen) resetFlow()
    onOpenChange(nextOpen)
  }

  async function handleContinue(): Promise<void> {
    if (tab === AuthTab.Register && !hasAcceptedTerms) return
    // Phone path — REAL Supabase phone OTP (M1-07). Register creates the user
    // and carries the name into metadata (like email); sign-in never creates.
    if (!isValidPhone(phone)) {
      setError(t.validation.phoneInvalid)
      return
    }
    setError('')
    setIsSubmitting(true)
    const result = await auth.sendPhoneOtp(phone, {
      isRegister: tab === AuthTab.Register,
      fullName: fullName.trim() || undefined,
    })
    setIsSubmitting(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    setOtp('')
    setStep(AuthStep.Otp)
  }

  async function handleGoogle(): Promise<void> {
    if (tab === AuthTab.Register && !hasAcceptedTerms) return
    setError('')
    setIsSubmitting(true)
    // Starts the real Google OAuth flow via the single auth authority. On
    // success the browser redirects to Google (no step advance); on failure we
    // surface the returned message and stay on the entry step.
    const result = await auth.signInWithGoogle(redirectTo)
    if (!result.ok) {
      setError(result.message)
    }
    setIsSubmitting(false)
  }

  async function handleConfirmOtp(): Promise<void> {
    if (!isCompleteOtp(otp)) {
      setError(t.validation.otpIncomplete)
      return
    }
    setError('')
    setIsSubmitting(true)
    // REAL Supabase code verification — establishes the session on success.
    const result = await auth.verifyPhoneOtp(phone, otp)
    setIsSubmitting(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    if (tab === AuthTab.Register) {
      setFullName('')
      setStep(AuthStep.FullName)
    } else {
      // Sign-in completes after a verified code → go to the dashboard.
      completeAndRedirect()
    }
  }

  async function handleResend(): Promise<void> {
    setError('')
    setIsSubmitting(true)
    // REAL Supabase resend — re-requests the SMS code for the same number.
    const result = await auth.sendPhoneOtp(phone, {
      isRegister: tab === AuthTab.Register,
      fullName: fullName.trim() || undefined,
    })
    setIsSubmitting(false)
    if (!result.ok) setError(result.message)
  }

  function handleBackToEntry(): void {
    setError('')
    setOtp('')
    setStep(AuthStep.Entry)
  }

  async function handleConfirmName(): Promise<void> {
    if (!isValidFullName(fullName)) {
      setError(t.validation.nameRequired)
      return
    }
    setError('')
    setIsSubmitting(true)
    // Attach the captured name to the verified phone user (like email metadata).
    const result = await auth.completePhoneProfile(fullName)
    setIsSubmitting(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    // Registration done → go to the dashboard (not just close the modal).
    completeAndRedirect()
  }

  // The entry step always shows the tabs; OTP / full-name show only their body.
  const entryBody = (
    <Tabs
      value={tab}
      onValueChange={handleTabChange}
      tabs={authTabs}
      ariaLabel={t.dialogLabel}
      activeColor="danger"
      listClassName="justify-start"
      renderContent={(value) => (
        <AuthEntryPanel
          mode={value as AuthTab}
          hasAcceptedTerms={hasAcceptedTerms}
          onTermsChange={setHasAcceptedTerms}
          phone={phone}
          onPhoneChange={(v) => {
            setPhone(v)
            if (error) setError('')
          }}
          phoneError={error}
          isSubmitting={isSubmitting}
          onContinue={() => void handleContinue()}
          onCancel={close}
          onGoogle={() => void handleGoogle()}
        />
      )}
    />
  )

  const otpBody = (
    <OtpStep
      code={otp}
      onCodeChange={(v) => {
        setOtp(v)
        if (error) setError('')
      }}
      error={error}
      isSubmitting={isSubmitting}
      onConfirm={() => void handleConfirmOtp()}
      onResend={() => void handleResend()}
      onBack={handleBackToEntry}
    />
  )

  const nameBody = (
    <FullNameStep
      fullName={fullName}
      onFullNameChange={(v) => {
        setFullName(v)
        if (error) setError('')
      }}
      error={error}
      isSubmitting={isSubmitting}
      onConfirm={() => void handleConfirmName()}
    />
  )

  const stepBody = step === AuthStep.Entry ? entryBody : step === AuthStep.Otp ? otpBody : nameBody

  // Mobile: Entry is a FULL-WIDTH band (w-screen, like desktop) centered
  // vertically over the bg-black/30 backdrop — full width, but NOT full height.
  // It caps at max-h-[90vh] so tall content scrolls inside the band.
  // OTP / full-name are a bottom-sheet.
  if (!isDesktop) {
    if (step === AuthStep.Entry) {
      return (
        <DialogPrimitive.Root open={open} onOpenChange={handleOpenChange}>
          <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-black/30" />
            <DialogPrimitive.Content
              onOpenAutoFocus={(event) => event.preventDefault()}
              className="fixed top-1/2 left-1/2 z-50 flex max-h-[90vh] w-screen -translate-x-1/2 -translate-y-1/2 flex-col overflow-y-auto bg-white px-[15px] py-5 shadow-section focus:outline-none"
            >
              <DialogPrimitive.Title className="sr-only">{t.dialogLabel}</DialogPrimitive.Title>
              {entryBody}
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
      )
    }
    return (
      <BottomSheet open={open} onOpenChange={handleOpenChange} title={t.dialogLabel} hideHeader>
        {stepBody}
      </BottomSheet>
    )
  }

  // Desktop: a FULL-WIDTH white panel band centered on screen over a bg-black/30
  // backdrop (Figma 819-110500: `bg-white size-full px-[405px] py-[40px]`). The
  // panel spans the viewport width; the step content is a centered 420px column
  // (360px for OTP) via mx-auto, matching the Figma inner column. This is NOT a
  // narrow card — the earlier `w-[420px]` card was the bug the owner flagged.
  const contentColumnWidth = step === AuthStep.Otp ? 'max-w-[360px]' : 'max-w-[420px]'

  return (
    <DialogPrimitive.Root open={open} onOpenChange={handleOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-black/30" />
        <DialogPrimitive.Content
          onOpenAutoFocus={(event) => event.preventDefault()}
          className="fixed top-1/2 left-1/2 z-50 flex max-h-[90vh] w-screen -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center overflow-y-auto bg-white px-6 py-10 shadow-section focus:outline-none"
        >
          <DialogPrimitive.Title className="sr-only">{t.dialogLabel}</DialogPrimitive.Title>
          {/* Centered content column — Figma inner column (420px / 360px OTP). */}
          <div className={`mx-auto w-full ${contentColumnWidth}`}>{stepBody}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

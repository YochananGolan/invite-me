'use client'

import * as React from 'react'

import { Button } from '@/components/base/button'
import { he } from '@/i18n/he'
import { OtpInput } from './otp-input'

/**
 * OtpStep — the SMS code screen (Figma 821-111062 desktop / 817-109336 mobile).
 *
 * Column with `gap-[40px]`: a red (danger #C70700) Medium title with
 * `tracking-[1.62px]`, the 6-box `OtpInput`, a full-width `אישור` primary
 * button, and a `justify-between` row of underlined links
 * (`חזרה לעמוד הקודם` back · `שליחה חוזרת` resend).
 *
 * Presentational: state + stub calls live in `auth-modal.tsx`.
 */
interface OtpStepProps {
  code: string
  onCodeChange: (value: string) => void
  error?: string
  isSubmitting?: boolean
  onConfirm: () => void
  onResend: () => void
  onBack: () => void
}

const t = he.auth.screens

/**
 * Seconds the "resend" link stays disabled after a code is sent. Guards against
 * accidental or abusive repeated SMS sends from the client; Supabase rate limits
 * are the server-side backstop. A code is already sent when this step mounts, so
 * the cooldown starts immediately.
 */
const RESEND_COOLDOWN_SECONDS = 60

/** Format remaining seconds as m:ss (e.g. 59 → "0:59", 5 → "0:05"). */
function formatCountdown(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${seconds.toString().padStart(2, '0')}`
}

export function OtpStep({
  code,
  onCodeChange,
  error,
  isSubmitting = false,
  onConfirm,
  onResend,
  onBack,
}: OtpStepProps): React.JSX.Element {
  // Countdown gating the resend link. Starts full on mount (a code was just
  // sent) and resets to full after each resend.
  const [cooldown, setCooldown] = React.useState(RESEND_COOLDOWN_SECONDS)

  React.useEffect(() => {
    if (cooldown <= 0) return
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => clearInterval(timer)
  }, [cooldown])

  const isCoolingDown = cooldown > 0
  const resendDisabled = isSubmitting || isCoolingDown
  const resendLabel = isCoolingDown
    ? t.otp.resendCooldown.replace('{time}', formatCountdown(cooldown))
    : t.otp.resend

  function handleResendClick(): void {
    if (resendDisabled) return
    setCooldown(RESEND_COOLDOWN_SECONDS)
    onResend()
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    onConfirm()
  }

  return (
    <form dir="rtl" onSubmit={handleSubmit} className="flex w-full flex-col items-end gap-10">
      <h2 className="w-full text-right text-lg font-medium tracking-[1.62px] text-danger">
        {t.otp.title}
      </h2>

      <OtpInput value={code} onValueChange={onCodeChange} hasError={Boolean(error)} />

      {/* Validation message, linked to the group for screen readers. */}
      {error ? (
        <p role="alert" className="-mt-6 w-full text-right text-sm text-error">
          {error}
        </p>
      ) : null}

      <Button type="submit" color="primary" isBlock isLoading={isSubmitting}>
        {t.actions.confirm}
      </Button>

      <div className="flex w-full items-center justify-between text-base text-neutral-600">
        {/* Back is on the left, resend on the right (justify-between in RTL). */}
        <button
          type="button"
          disabled={isSubmitting}
          onClick={onBack}
          className="cursor-pointer underline underline-offset-2 outline-none transition-colors hover:text-neutral-900 focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
        >
          {t.otp.back}
        </button>
        <button
          type="button"
          disabled={resendDisabled}
          aria-live="polite"
          onClick={handleResendClick}
          className="cursor-pointer underline underline-offset-2 outline-none transition-colors hover:text-neutral-900 focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50 disabled:no-underline"
        >
          {resendLabel}
        </button>
      </div>
    </form>
  )
}

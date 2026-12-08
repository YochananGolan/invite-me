'use client'

import * as React from 'react'

import { Button } from '@/components/base/button'
import { TextField } from '@/components/base/text-field'
import { Checkbox } from '@/components/base/checkbox'
import { RegistrationTermsDialog } from './registration-terms-dialog'
import { he } from '@/i18n/he'
import { AuthTab } from './auth-flow'

/**
 * AuthEntryPanel — one tab body of the auth modal (Figma register 817-110052 /
 * sign-in 821-110885, and the mobile 821-110612 / 821-111185 variants).
 *
 * Layout: a right-aligned column with `gap-6` holding — an optional title
 * block (register only), a full-width TEXT-ONLY outline Google button, the
 * phone TextField, and the `המשך` / `ביטול` action row (`gap-[27px]`, cancel is
 * `w-[196px]` on desktop).
 *
 * It is presentational: all state and the stub calls live in `auth-modal.tsx`;
 * this component only renders fields and raises callbacks. The register vs
 * sign-in differences (title block, Google label) are selected by `mode`.
 */
interface AuthEntryPanelProps {
  mode: AuthTab
  phone: string
  onPhoneChange: (value: string) => void
  phoneError?: string
  isSubmitting?: boolean
  onContinue: () => void
  onCancel: () => void
  onGoogle: () => void
  hasAcceptedTerms: boolean
  onTermsChange: (accepted: boolean) => void
}

const t = he.auth.screens

export function AuthEntryPanel({
  mode,
  phone,
  onPhoneChange,
  phoneError,
  isSubmitting = false,
  onContinue,
  onCancel,
  onGoogle,
  hasAcceptedTerms,
  onTermsChange,
}: AuthEntryPanelProps): React.JSX.Element {
  const isRegister = mode === AuthTab.Register
  const [isTermsOpen, setIsTermsOpen] = React.useState(false)
  const termsLinkRef = React.useRef<HTMLButtonElement>(null)
  const isConsentMissing = isRegister && !hasAcceptedTerms
  const googleLabel = isRegister ? t.register.googleButton : t.signIn.googleButton

  function handleSubmit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (isConsentMissing || isSubmitting) return
    onContinue()
  }

  return (
    <form
      dir="rtl"
      noValidate
      onSubmit={handleSubmit}
      // gap-6 keeps the vertical rhythm for the Google + phone stack while
      // letting the content fit the modal's max-h-[90vh] without a scrollbar
      // on short desktop windows.
      className="flex w-full flex-col items-end gap-6"
    >
      {/* Title block — register only (sign-in is leaner). */}
      {isRegister ? (
        <div className="flex w-full flex-col items-start gap-[5px] text-right">
          <h2 className="text-lg font-medium text-neutral-900">{t.register.title}</h2>
          <p className="text-base text-neutral-900">{t.register.subtitle}</p>
        </div>
      ) : null}

      {/* Text-only Google outline button (no G glyph in the Figma design). */}
      <Button
        type="button"
        variant="outline"
        color="primary"
        isBlock
        isDisabled={isSubmitting || isConsentMissing}
        onClick={onGoogle}
        className="text-base"
      >
        {googleLabel}
      </Button>

      {/* Phone field (reuses the base TextField: #707070 label + placeholder,
          1px bottom rule). */}
      <TextField
        type="tel"
        label={t.phoneStep.label}
        placeholder={t.phoneStep.placeholder}
        value={phone}
        onValueChange={onPhoneChange}
        hasError={Boolean(phoneError)}
        message={phoneError ?? ''}
      />

      {isRegister ? (
        <div className="w-full text-right">
          <Checkbox
            checked={hasAcceptedTerms}
            onCheckedChange={onTermsChange}
            isDisabled={isSubmitting}
            controlClassName="cursor-pointer border-primary data-[state=checked]:bg-primary disabled:cursor-not-allowed"
            label={
              <>
                {t.register.consentPrefix}
                <button
                  ref={termsLinkRef}
                  type="button"
                  className="cursor-pointer underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-primary"
                  onClick={(event) => {
                    event.preventDefault()
                    setIsTermsOpen(true)
                  }}
                >
                  {t.register.consentLink}
                </button>
                {t.register.consentSuffix}
              </>
            }
          />
          <RegistrationTermsDialog
            open={isTermsOpen}
            onOpenChange={setIsTermsOpen}
            triggerRef={termsLinkRef}
          />
        </div>
      ) : null}

      {/* Actions row. DESKTOP (Figma 819:110520): המשך primary flex-1 on the
          LEFT, ביטול outline FIXED w-196 on the RIGHT. MOBILE (Figma 821:110873):
          BOTH buttons flex-1 (equal 50/50), gap-27, המשך bg #005179 (Blue dark,
          not the desktop #006ea4) and 16px text, ביטול outline #006ea4 16px.
          dir="rtl" + flex-row-reverse keeps המשך left / ביטול right on both. */}
      <div className="flex w-full flex-row-reverse items-center gap-[27px]">
        <Button
          type="submit"
          color="primary"
          isLoading={isSubmitting}
          isDisabled={isConsentMissing}
          className="flex-1 max-md:bg-[#005179] max-md:text-base max-md:hover:bg-[#005179]"
        >
          {t.actions.continue}
        </Button>
        <Button
          type="button"
          variant="outline"
          color="primary"
          isDisabled={isSubmitting}
          onClick={onCancel}
          className="w-[196px] shrink-0 max-md:w-auto max-md:flex-1 max-md:text-base"
        >
          {t.actions.cancel}
        </Button>
      </div>
    </form>
  )
}

'use client'

import * as React from 'react'

import { Button } from '@/components/base/button'
import { TextField } from '@/components/base/text-field'
import { he } from '@/i18n/he'

/**
 * FullNameStep — the register-only name capture screen (Figma 821-111429
 * desktop / 821-111349 mobile).
 *
 * Column with `gap-[40px]`: a red (danger #C70700) Medium title, a single
 * `שם מלא` TextField (reusing the base field: #707070 label/placeholder, 1px
 * bottom rule), and a full-width `אישור` primary button.
 *
 * Presentational: state + stub call live in `auth-modal.tsx`.
 */
interface FullNameStepProps {
  fullName: string
  onFullNameChange: (value: string) => void
  error?: string
  isSubmitting?: boolean
  onConfirm: () => void
}

const t = he.auth.screens

export function FullNameStep({
  fullName,
  onFullNameChange,
  error,
  isSubmitting = false,
  onConfirm,
}: FullNameStepProps): React.JSX.Element {
  function handleSubmit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    onConfirm()
  }

  return (
    <form dir="rtl" onSubmit={handleSubmit} className="flex w-full flex-col items-end gap-10">
      <h2 className="w-full text-right text-lg font-medium text-danger">{t.fullNameStep.title}</h2>

      <TextField
        label={he.auth.fullNameLabel}
        placeholder={he.auth.fullNamePlaceholder}
        value={fullName}
        onValueChange={onFullNameChange}
        hasError={Boolean(error)}
        message={error ?? ''}
      />

      <Button type="submit" color="primary" isBlock isLoading={isSubmitting}>
        {t.actions.confirm}
      </Button>
    </form>
  )
}

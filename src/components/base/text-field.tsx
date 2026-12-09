'use client'

import * as React from 'react'

import { cn } from '@/lib/utils'

/**
 * TextField — single-line text input (recreated from base-text-field.vue).
 *
 * From Figma file cVa2UIEga92Q2Y3lV2oX8f, symbol "Text Field" (node 86:280):
 *   - label above (14px Heebo, Gray; Red when in error)
 *   - value row (16px Heebo; placeholder Gray, value Black)
 *   - a 1px bottom underline instead of a full border
 *   - error text replaces the label above the input; help text is below
 * The underline SVGs in Figma are flat 1px lines, so a `border-b` with a color
 * token reproduces them exactly without importing assets.
 *
 * Label, input and message are linked via `htmlFor`/`id` and `aria-describedby`
 * so screen readers announce the field and its error together.
 */
type InputType = 'text' | 'email' | 'password' | 'tel' | 'number' | 'search'

interface TextFieldProps {
  name?: string
  maxLength?: number
  ariaLabel?: string
  className?: string
  value?: string
  onValueChange?: (value: string) => void
  label?: string
  placeholder?: string
  message?: string
  type?: InputType
  hasError?: boolean
  isDisabled?: boolean
  isRequired?: boolean
  isDigitsOnly?: boolean
  /** Optional leading icon node. */
  icon?: React.ReactNode
}

export function TextField({
  name,
  maxLength,
  ariaLabel,
  className,
  value = '',
  onValueChange,
  label = '',
  placeholder = '',
  message = '',
  type = 'text',
  hasError = false,
  isDisabled = false,
  isRequired = false,
  isDigitsOnly = false,
  icon,
}: TextFieldProps): React.JSX.Element {
  // Stable, SSR-safe unique ids to associate label/input/message.
  const uid = React.useId()
  const inputId = `base-text-field-${uid}`
  const messageId = `base-text-field-message-${uid}`

  const borderClasses = hasError ? 'border-error' : 'border-neutral-300 focus-within:border-primary'

  return (
    <div className={cn('flex w-full flex-col gap-2', className)}>
      {/* Label sits above the field, right-aligned for RTL. */}
      {label || (hasError && message) ? (
        <label
          htmlFor={inputId}
          id={hasError && message ? messageId : undefined}
          className={cn('text-right text-sm', hasError ? 'text-error' : 'text-neutral-600')}
        >
          {hasError && message ? message : label}
        </label>
      ) : null}

      {/* Input row: optional leading icon + the field itself. The bottom border
          is the visual "underline" from Figma. */}
      <div className={cn('flex items-center gap-2 border-b pb-2 transition-colors', borderClasses)}>
        {icon ? <span className="flex shrink-0 items-center text-neutral-600">{icon}</span> : null}

        <input
          name={name}
          id={inputId}
          value={value}
          type={type}
          inputMode={isDigitsOnly ? 'numeric' : undefined}
          pattern={isDigitsOnly ? '[0-9]*' : undefined}
          maxLength={maxLength}
          placeholder={placeholder}
          disabled={isDisabled}
          aria-label={ariaLabel || label || placeholder || undefined}
          aria-invalid={hasError || undefined}
          required={isRequired}
          aria-describedby={hasError && message ? messageId : undefined}
          className="w-full bg-transparent text-right text-base text-neutral-900 outline-none placeholder:text-neutral-600 disabled:cursor-not-allowed disabled:opacity-50"
          onChange={(event) => {
            const nextValue = event.target.value
            // Reject invalid paste/input rather than turning e.g. 1.5 into 15.
            if (isDigitsOnly && !/^[0-9]*$/.test(nextValue)) return
            onValueChange?.(nextValue)
          }}
        />
      </div>

      {/* Help / error message, linked to the input via aria-describedby. */}
      {message && !hasError ? (
        <p
          id={messageId}
          className={cn('text-right text-sm', hasError ? 'text-error' : 'text-neutral-600')}
        >
          {message}
        </p>
      ) : null}
    </div>
  )
}

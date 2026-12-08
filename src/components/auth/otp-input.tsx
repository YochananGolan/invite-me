'use client'

import * as React from 'react'

import { cn } from '@/lib/utils'
import { he } from '@/i18n/he'
import { OTP_LENGTH } from './auth-flow'

/**
 * OtpInput — the 6-box SMS code field from the auth OTP screens (Figma nodes
 * 821-111062 desktop / 817-109336 mobile).
 *
 * Box geometry is 1:1 from the spec: `w-[51.667px] h-[50.5px]`,
 * `border-[1.675px] border-neutral-600` (Gray #707070), `rounded-[6.7px]`,
 * single centered 18px digit. The row is `justify-between` across the content
 * width. On mobile the boxes shrink to fit a 360-wide column while keeping the
 * aspect ratio.
 *
 * Behavior: digit entry auto-advances to the next box; Backspace on an empty
 * box moves focus back and clears the previous; pasting a 6-digit string fills
 * every box. The value is fully controlled by the parent (one `code` string).
 *
 * Accessibility: the group is a labelled region; each box is a labelled
 * single-char numeric input with `inputMode="numeric"`.
 */
interface OtpInputProps {
  /** Current code, 0..OTP_LENGTH digits. */
  value: string
  onValueChange: (value: string) => void
  /** Marks every box as invalid (red border) for the error state. */
  hasError?: boolean
  isDisabled?: boolean
}

const t = he.auth.screens.otp

/** Keep only digits and clamp to OTP_LENGTH. */
function sanitize(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, OTP_LENGTH)
}

export function OtpInput({
  value,
  onValueChange,
  hasError = false,
  isDisabled = false,
}: OtpInputProps): React.JSX.Element {
  const inputsRef = React.useRef<Array<HTMLInputElement | null>>([])
  const digits = React.useMemo(() => {
    const chars = value.split('')
    return Array.from({ length: OTP_LENGTH }, (_, i) => chars[i] ?? '')
  }, [value])

  function focusBox(index: number): void {
    const clamped = Math.max(0, Math.min(OTP_LENGTH - 1, index))
    inputsRef.current[clamped]?.focus()
    inputsRef.current[clamped]?.select()
  }

  function setDigitAt(index: number, digit: string): void {
    const next = digits.slice()
    next[index] = digit
    onValueChange(next.join('').slice(0, OTP_LENGTH))
  }

  function handleChange(index: number, raw: string): void {
    const cleaned = raw.replace(/\D/g, '')
    if (cleaned.length === 0) {
      setDigitAt(index, '')
      return
    }
    // Typing (or an autofill chunk) can deliver more than one digit: spread it
    // across the following boxes and land focus on the last filled box.
    const chars = cleaned.split('')
    const next = digits.slice()
    let cursor = index
    for (const char of chars) {
      if (cursor >= OTP_LENGTH) break
      next[cursor] = char
      cursor += 1
    }
    onValueChange(next.join('').slice(0, OTP_LENGTH))
    focusBox(cursor)
  }

  function handleKeyDown(index: number, event: React.KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'Backspace') {
      if (digits[index]) {
        // Clear the current box in place.
        setDigitAt(index, '')
        return
      }
      // Empty box: step back, clearing the previous digit.
      if (index > 0) {
        event.preventDefault()
        setDigitAt(index - 1, '')
        focusBox(index - 1)
      }
      return
    }
    if (event.key === 'ArrowLeft') {
      // Visual left in RTL is the next box.
      event.preventDefault()
      focusBox(index + 1)
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      focusBox(index - 1)
    }
  }

  function handlePaste(index: number, event: React.ClipboardEvent<HTMLInputElement>): void {
    event.preventDefault()
    const pasted = sanitize(event.clipboardData.getData('text'))
    if (!pasted) return
    const next = digits.slice()
    let cursor = index
    for (const char of pasted.split('')) {
      if (cursor >= OTP_LENGTH) break
      next[cursor] = char
      cursor += 1
    }
    onValueChange(next.join('').slice(0, OTP_LENGTH))
    focusBox(cursor)
  }

  return (
    // dir="ltr" so box 1 renders on the left and the code reads left-to-right,
    // matching how a numeric SMS code is read even inside the RTL layout.
    <div
      role="group"
      aria-label={t.inputGroupLabel}
      dir="ltr"
      className="flex w-full items-center justify-between"
    >
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            inputsRef.current[index] = el
          }}
          type="text"
          inputMode="numeric"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          maxLength={1}
          disabled={isDisabled}
          aria-label={`${t.boxLabel} ${index + 1}`}
          aria-invalid={hasError || undefined}
          value={digit}
          onChange={(event) => handleChange(index, event.target.value)}
          onKeyDown={(event) => handleKeyDown(index, event)}
          onPaste={(event) => handlePaste(index, event)}
          onFocus={(event) => event.target.select()}
          className={cn(
            'h-[50.5px] w-[51.667px] max-w-[14%] rounded-[6.7px] border-[1.675px] bg-white text-center text-lg text-neutral-900 outline-none transition-colors',
            'focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary',
            'disabled:cursor-not-allowed disabled:opacity-50',
            hasError ? 'border-error' : 'border-neutral-600',
          )}
        />
      ))}
    </div>
  )
}

'use client'

import * as React from 'react'
import * as SelectPrimitive from '@radix-ui/react-select'

import { cn } from '@/lib/utils'

/**
 * Select — single-choice dropdown built on Radix (recreated from
 * base-select.vue).
 *
 * The trigger mirrors the Figma "Text Field" combo-box variant (file
 * cVa2UIEga92Q2Y3lV2oX8f, node 812:18122): underline, 16px Heebo text, Gray
 * placeholder and a trailing (right, RTL) chevron that rotates when open.
 *
 * The open option list has no dedicated Figma symbol, so its panel stays
 * consistent with the system: white surface, section shadow, 16px options,
 * neutral-200 highlight, primary check on the selected option.
 *
 * Radix select values are strings; the public API accepts string | number and
 * maps on the way in/out, and emits only defined values (mirrors the Vue
 * computed setter guard).
 */
interface SelectOption {
  label: string
  value: string | number
  isDisabled?: boolean
}

interface SelectProps {
  ariaLabel?: string
  className?: string
  iconClassName?: string
  value?: string | number
  onValueChange?: (value: string | number) => void
  options: SelectOption[]
  label?: string
  placeholder?: string
  message?: string
  hasError?: boolean
  isDisabled?: boolean
  side?: 'top' | 'right' | 'bottom' | 'left'
}

export function Select({
  ariaLabel,
  className,
  iconClassName,
  value,
  onValueChange,
  options,
  label = '',
  placeholder = '',
  message = '',
  hasError = false,
  isDisabled = false,
  side = 'bottom',
}: SelectProps): React.JSX.Element {
  const uid = React.useId()
  const triggerId = `base-select-${uid}`
  const messageId = `base-select-message-${uid}`

  const valueByKey = new Map(options.map((option) => [String(option.value), option.value]))
  const hasValue = value !== undefined && value !== ''

  const triggerBorderClasses = hasError
    ? 'border-error'
    : 'border-neutral-300 data-[state=open]:border-primary'

  return (
    <div className={cn('flex w-full flex-col gap-2', className)}>
      {/* Label above the trigger, right-aligned for RTL (matches Text Field). */}
      {label ? (
        <label htmlFor={triggerId} className="text-right text-sm text-neutral-600">
          {label}
        </label>
      ) : null}

      <SelectPrimitive.Root
        dir="rtl"
        disabled={isDisabled}
        value={value !== undefined ? String(value) : undefined}
        onValueChange={(next) => {
          const original = valueByKey.get(next)
          if (original !== undefined) onValueChange?.(original)
        }}
      >
        {/* Trigger reuses the Text Field look: underline + 16px text + chevron. */}
        <SelectPrimitive.Trigger
          id={triggerId}
          aria-label={ariaLabel}
          aria-describedby={hasError && message ? messageId : undefined}
          className={cn(
            'group flex w-full cursor-pointer items-center gap-2 border-b pb-2 text-right transition-colors focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50',
            triggerBorderClasses,
          )}
        >
          <span
            className={cn(
              'min-w-0 flex-1 text-right text-base',
              hasValue ? 'text-neutral-900' : 'text-neutral-600',
            )}
          >
            <SelectPrimitive.Value placeholder={placeholder} />
          </span>

          {/* Combo-box chevron on the trailing edge (physical left in RTL); flips when open. */}
          <SelectPrimitive.Icon
            className={cn(
              'shrink-0 text-neutral-600 transition-transform group-data-[state=open]:rotate-180',
              iconClassName,
            )}
          >
            <svg viewBox="0 0 12 7" fill="none" className="h-[7px] w-3" aria-hidden="true">
              <path
                d="M1 1L6 6L11 1"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>

        <SelectPrimitive.Portal>
          {/* Dropdown panel: white surface, section shadow, 16px options,
              neutral-200 highlight (no Figma source for the open list). */}
          <SelectPrimitive.Content
            position="popper"
            side={side}
            sideOffset={4}
            className="z-50 max-h-60 min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-md bg-white shadow-section"
          >
            <SelectPrimitive.Viewport className="p-1">
              {options.map((option) => (
                <SelectPrimitive.Item
                  key={String(option.value)}
                  value={String(option.value)}
                  disabled={option.isDisabled}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded px-3 py-2 text-right text-base text-neutral-900 outline-none select-none data-[highlighted]:bg-neutral-200 data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50"
                >
                  <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
                  <SelectPrimitive.ItemIndicator className="text-primary">
                    <svg viewBox="0 0 18 18" fill="none" className="size-4" aria-hidden="true">
                      <path
                        d="M4.28102 8.28125L8.65624 12.6565L15.5626 5.75011"
                        stroke="currentColor"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </SelectPrimitive.ItemIndicator>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.Viewport>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>

      {/* Help / error message, linked to the trigger via aria-describedby. */}
      {message ? (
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

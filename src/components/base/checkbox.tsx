'use client'

import * as CheckboxPrimitive from '@radix-ui/react-checkbox'
import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

/**
 * Checkbox — single checkbox built on Radix for keyboard/ARIA behavior
 * (recreated from base-checkbox.vue).
 *
 * From Figma file cVa2UIEga92Q2Y3lV2oX8f, symbol "Check Box" (node 230:3522):
 *   - 18px box, 2px radius, white fill + 1px black border when unchecked
 *   - checked: black fill with a white check mark
 */
interface CheckboxProps {
  checked?: boolean
  onCheckedChange?: (checked: boolean) => void
  label?: ReactNode
  ariaLabel?: string
  className?: string
  controlClassName?: string
  isDisabled?: boolean
  checkedIndicator?: ReactNode
}

export function Checkbox({
  checked = false,
  onCheckedChange,
  label = '',
  ariaLabel,
  className,
  controlClassName,
  isDisabled = false,
  checkedIndicator,
}: CheckboxProps) {
  const Wrapper = label ? 'label' : 'span'
  return (
    <Wrapper
      className={cn(
        'inline-flex items-center gap-2',
        isDisabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer',
        className,
      )}
    >
      <CheckboxPrimitive.Root
        checked={checked}
        aria-label={ariaLabel}
        disabled={isDisabled}
        // Radix emits `true | false | 'indeterminate'`; collapse to boolean.
        onCheckedChange={(value) => onCheckedChange?.(value === true)}
        className={cn(
          'relative flex size-[18px] shrink-0 items-center justify-center rounded-[2px] border border-neutral-900 bg-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 data-[state=checked]:bg-neutral-900',
          isDisabled ? 'cursor-not-allowed' : 'cursor-pointer',
          controlClassName,
        )}
      >
        <CheckboxPrimitive.Indicator className="flex items-center justify-center text-white">
          {/* White check mark; path matches the Figma checked asset. */}
          {checkedIndicator ?? (
            <svg viewBox="0 0 18 18" fill="none" className="size-full" aria-hidden="true">
              <path
                d="M4.28102 8.28125L8.65624 12.6565L15.5626 5.75011"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </CheckboxPrimitive.Indicator>
      </CheckboxPrimitive.Root>

      {label ? <span className="text-base text-neutral-900">{label}</span> : null}
    </Wrapper>
  )
}

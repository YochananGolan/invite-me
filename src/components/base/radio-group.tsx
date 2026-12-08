'use client'

import * as RadioGroupPrimitive from '@radix-ui/react-radio-group'

import { cn } from '@/lib/utils'

/**
 * RadioGroup — mutually exclusive options built on Radix (recreated from
 * base-radio-group.vue).
 *
 * From Figma file cVa2UIEga92Q2Y3lV2oX8f, symbol "Radio Button" (node 230:3526):
 *   - 18px circle, white fill + 1px black border
 *   - checked: border stays, a centered black dot (r=3.75) appears
 *
 * Radios are always rendered as a group so one value owns the selection and
 * keyboard arrow navigation works across the set (from the Radix primitive).
 *
 * Radix radio values are strings; the public API accepts string | number and
 * maps on the way in/out so numeric option values round-trip unchanged.
 */
interface RadioOption {
  label: string
  value: string | number
  isDisabled?: boolean
}

interface RadioGroupProps {
  value?: string | number
  onValueChange?: (value: string | number) => void
  options: RadioOption[]
  orientation?: 'horizontal' | 'vertical'
  isDisabled?: boolean
}

export function RadioGroup({
  value,
  onValueChange,
  options,
  orientation = 'vertical',
  isDisabled = false,
}: RadioGroupProps) {
  // Build a string->original lookup so the emitted value keeps its original type.
  const valueByKey = new Map(options.map((option) => [String(option.value), option.value]))

  return (
    <RadioGroupPrimitive.Root
      value={value !== undefined ? String(value) : undefined}
      disabled={isDisabled}
      orientation={orientation}
      onValueChange={(next) => {
        const original = valueByKey.get(next)
        if (original !== undefined) onValueChange?.(original)
      }}
      className={cn('flex gap-4', orientation === 'vertical' ? 'flex-col' : 'flex-row flex-wrap')}
    >
      {options.map((option) => (
        <label
          key={String(option.value)}
          className={cn(
            'inline-flex items-center gap-2',
            isDisabled || option.isDisabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer',
          )}
        >
          <RadioGroupPrimitive.Item
            value={String(option.value)}
            disabled={option.isDisabled}
            className="flex size-[18px] shrink-0 items-center justify-center rounded-full border border-neutral-900 bg-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            <RadioGroupPrimitive.Indicator className="flex items-center justify-center">
              {/* Centered black dot (r=3.75 in an 18px box ≈ 42%). */}
              <span className="block size-[7.5px] rounded-full bg-neutral-900" />
            </RadioGroupPrimitive.Indicator>
          </RadioGroupPrimitive.Item>

          <span className="text-base text-neutral-900">{option.label}</span>
        </label>
      ))}
    </RadioGroupPrimitive.Root>
  )
}

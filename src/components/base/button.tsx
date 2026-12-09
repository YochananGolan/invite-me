'use client'

import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'
import { Spinner } from './spinner'

/**
 * Button — primary action control (recreated from base-button.vue).
 *
 * Geometry and states come from Figma file cVa2UIEga92Q2Y3lV2oX8f, symbols
 * "Button" (node 3:680) and "Button Outline" (node 3:687):
 *   - pill radius 25px, vertical padding 8px, centered 18px Heebo text
 *   - solid: filled background, white Bold text; hover darkens, pressed = black
 *   - outline: 1px border + colored Regular text; hover darkens, pressed fills
 * The `primary` (Blue) and `accent` (Rose) palettes follow the same pattern,
 * only the color token changes.
 *
 * The cva map mirrors the Vue BASE/SOLID/OUTLINE class maps verbatim so the
 * variants/states stay pixel-identical.
 */
const buttonVariants = cva(
  // Shared layout: pill shape, 18px text, focus ring for keyboard users.
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-[25px] px-4 py-2 text-lg transition-colors ' +
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ' +
    'disabled:cursor-not-allowed disabled:opacity-50',
  {
    variants: {
      variant: {
        solid: 'font-bold text-white',
        outline: 'border font-normal',
      },
      color: {
        primary: '',
        accent: '',
      },
      isBlock: {
        true: 'w-full',
        false: '',
      },
    },
    compoundVariants: [
      // Solid: filled background + white bold text; pressed goes to black per Figma.
      {
        variant: 'solid',
        color: 'primary',
        class: 'bg-primary hover:bg-primary-dark active:bg-neutral-900 focus-visible:ring-primary',
      },
      {
        variant: 'solid',
        color: 'accent',
        class: 'bg-accent hover:bg-accent-darker active:bg-accent-dark focus-visible:ring-accent',
      },
      // Outline: 1px border + colored regular text; pressed fills with the base color.
      {
        variant: 'outline',
        color: 'primary',
        class:
          'border-primary text-primary hover:border-primary-dark hover:text-primary-dark active:bg-primary active:text-white focus-visible:ring-primary',
      },
      {
        variant: 'outline',
        color: 'accent',
        class:
          'border-accent text-accent hover:border-accent-darker hover:text-accent-darker active:bg-accent active:text-white focus-visible:ring-accent',
      },
    ],
    defaultVariants: {
      variant: 'solid',
      color: 'primary',
      isBlock: false,
    },
  },
)

type ButtonVariantProps = VariantProps<typeof buttonVariants>

interface ButtonProps extends Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  'color' | 'type'
> {
  variant?: NonNullable<ButtonVariantProps['variant']>
  color?: NonNullable<ButtonVariantProps['color']>
  type?: 'button' | 'submit' | 'reset'
  isDisabled?: boolean
  isLoading?: boolean
  isBlock?: boolean
  /** Leading icon node (icons come from Figma assets at call sites). */
  icon?: React.ReactNode
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'solid',
    color = 'primary',
    type = 'button',
    isDisabled = false,
    isLoading = false,
    isBlock = false,
    icon,
    className,
    children,
    ...props
  },
  ref,
) {
  // Disable interaction while loading to avoid duplicate submissions.
  const disabled = isDisabled || isLoading

  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled}
      aria-busy={isLoading || undefined}
      className={cn(buttonVariants({ variant, color, isBlock }), className)}
      {...props}
    >
      {/* Loading spinner replaces leading content while a request is in flight. */}
      {isLoading ? (
        <Spinner className="size-[18px]" />
      ) : icon ? (
        <span className="flex shrink-0 items-center">{icon}</span>
      ) : null}

      <span className="flex-1 text-center">{children}</span>
    </button>
  )
})

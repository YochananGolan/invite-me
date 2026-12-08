'use client'
import { useId } from 'react'
import Image from 'next/image'
import { he } from '@/i18n/he'
import { MAX_RSVP_COUNT } from '@/domain/guest-rsvp'

export function RsvpCounter({
  label,
  value,
  onChange,
  disabled = false,
}: {
  label: string
  value: number
  onChange: (value: number) => void
  disabled?: boolean
}): React.JSX.Element {
  const id = useId()
  return (
    <div className="w-[110px] space-y-2">
      <label htmlFor={id} className="block text-right text-[14px] leading-none text-neutral-600">
        {label}
      </label>
      <div className="flex items-center justify-between gap-1" dir="ltr">
        <button
          type="button"
          disabled={disabled || value >= MAX_RSVP_COUNT}
          aria-label={`${he.rsvp.increase}: ${label}`}
          onClick={() => onChange(value + 1)}
          className="flex size-[21px] shrink-0 cursor-pointer items-center justify-center rounded-full border border-primary disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Image src="/rsvp/plus.svg" alt="" width={10} height={10} />
        </button>
        <input
          id={id}
          type="number"
          min={0}
          max={MAX_RSVP_COUNT}
          value={value}
          disabled={disabled}
          onChange={(event) => {
            const next = Number(event.target.value)
            if (Number.isInteger(next) && next >= 0 && next <= MAX_RSVP_COUNT) onChange(next)
          }}
          className="min-w-0 flex-1 bg-transparent text-center text-[16px] focus-visible:outline-2 focus-visible:outline-primary [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        <button
          type="button"
          disabled={disabled || value === 0}
          aria-label={`${he.rsvp.decrease}: ${label}`}
          onClick={() => onChange(value - 1)}
          className="flex size-[21px] shrink-0 cursor-pointer items-center justify-center rounded-full border border-neutral-600 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Image src="/rsvp/minus.svg" alt="" width={10} height={1} />
        </button>
      </div>
    </div>
  )
}

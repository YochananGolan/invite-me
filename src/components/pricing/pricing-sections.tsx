import Image from 'next/image'
import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'
import { he } from '@/i18n/he'

interface PricingRow {
  messages: string
  price: string
  action?: ReactNode
}

interface PricingPlansTableProps {
  headingId: string
  heading: string
  rows: readonly PricingRow[]
  className?: string
}

export function PricingPlansTable({
  headingId,
  heading,
  rows,
  className,
}: PricingPlansTableProps): React.JSX.Element {
  const hasActions = rows.some((row) => row.action !== undefined)

  return (
    <section
      aria-labelledby={headingId}
      className={cn('flex min-w-0 w-full flex-col items-end gap-5 md:gap-2.5', className)}
    >
      <h2
        id={headingId}
        className="w-full text-right text-sm font-medium leading-normal text-black md:text-lg md:leading-[26px]"
      >
        {heading}
      </h2>
      <div className="relative w-full md:h-[250px]">
        <div aria-hidden="true" className="h-px w-full bg-danger md:absolute md:top-0" />
        <table className="w-full border-collapse text-sm text-black md:h-[250px] md:table-fixed">
          <tbody>
            {rows.map((row) => (
              <tr key={row.messages} className="border-b border-[#e0e0e0]">
                <td className="h-[50px] text-right">{row.messages}</td>
                <td
                  className={cn(
                    'h-[50px]',
                    hasActions ? 'w-[49px] pe-2.5 text-right' : 'text-left',
                  )}
                  dir="rtl"
                >
                  {row.price}
                </td>
                {hasActions && <td className="h-[50px] w-[57px] md:w-[75px]">{row.action}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

interface PricingIncludedFeaturesProps {
  headingId: string
  heading: string
  features: readonly string[]
  className?: string
  listClassName?: string
}

export function PricingIncludedFeatures({
  headingId,
  heading,
  features,
  className,
  listClassName,
}: PricingIncludedFeaturesProps): React.JSX.Element {
  return (
    <section
      aria-labelledby={headingId}
      className={cn('flex min-w-0 w-full flex-col items-end gap-[21px] md:gap-2.5', className)}
    >
      <h2
        id={headingId}
        className="w-full text-sm font-medium leading-normal text-black md:text-lg md:leading-[26px]"
      >
        {heading}
      </h2>
      <div aria-hidden="true" className="h-px w-full bg-danger" />
      <ul
        className={cn(
          'grid w-full grid-cols-1 gap-y-[18px] text-sm leading-[21px] text-black md:mt-1 md:gap-x-5 min-[75rem]:grid-cols-2',
          listClassName,
        )}
      >
        {features.map((feature) => (
          <li key={feature} className="flex items-center justify-start gap-1 text-right">
            <Image
              src="/prices/check.svg"
              alt=""
              aria-hidden="true"
              width={20}
              height={20}
              className="order-1"
            />
            <span className="order-2">{feature}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function PricingPhoto(): React.JSX.Element {
  return (
    <div className="relative h-[200px] w-full overflow-hidden bg-[#eeecec] md:aspect-[300/286] md:h-auto md:rounded-br-[50px] md:rounded-tl-[50px]">
      <Image
        src="/prices/prices-photo.png"
        alt={he.prices.imageAlt}
        fill
        sizes="(min-width: 1200px) 300px, (min-width: 768px) 35vw, 100vw"
        className="object-cover object-[center_71.93%] md:object-top"
      />
    </div>
  )
}

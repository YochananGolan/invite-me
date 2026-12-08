'use client'

import { GUEST_REPORT_FILTERS, type GuestFilter } from '@/domain/guest-list'
import { he } from '@/i18n/he'

export function GuestReports({
  onSelect,
}: {
  onSelect: (filter: GuestFilter) => void
}): React.JSX.Element {
  return (
    <div className="grid grid-cols-2 gap-2.5 pt-[5px] md:grid-cols-4 md:gap-5 md:pt-[30px]">
      {GUEST_REPORT_FILTERS.map((filter) => (
        <button
          key={filter}
          type="button"
          disabled={filter === 'available'}
          onClick={() => {
            if (filter !== 'available') onSelect(filter)
          }}
          className="flex min-w-0 cursor-pointer flex-col items-center justify-start gap-2.5 bg-neutral-200/25 p-[15px] text-primary focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40 md:h-[306px] md:justify-center md:px-5 md:pt-10 md:pb-[30px]"
        >
          <img src="/guests/list/report-mobile.svg" alt="" className="shrink-0 md:hidden" />
          <span className="relative hidden h-[114.012px] w-[97.199px] shrink-0 md:block">
            <img
              src="/guests/list/report-desktop.svg"
              alt=""
              className="absolute -left-[1.5px] -top-[1.5px] max-w-none"
            />
          </span>
          <span
            className={`max-w-[130px] text-center text-[14px] md:max-w-[174px] md:text-[20px] ${filter === 'approved' ? 'leading-[18px] md:leading-[22px]' : 'min-h-6 leading-[21px] md:leading-[29px]'}`}
          >
            {he.guestList.reports[filter]}
          </span>
        </button>
      ))}
    </div>
  )
}

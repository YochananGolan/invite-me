'use client'

import Image from 'next/image'
import { useRef, useEffect } from 'react'
import { Select } from '@/components/base/select'
import { he } from '@/i18n/he'
import type { GuestFilter } from '@/domain/guest-list'

const t = he.guestList
export function GuestListFilter({
  value,
  onChange,
  count,
  isMobile = false,
}: {
  value: GuestFilter
  onChange: (value: GuestFilter) => void
  count: number
  isMobile?: boolean
}): React.JSX.Element {
  return (
    <Select
      className="guest-list-filter"
      ariaLabel={t.filter}
      value={value === 'all' ? '' : value}
      placeholder={`${t.filters.all}${isMobile ? ` (${count})` : ''}`}
      onValueChange={(next) => onChange(next as GuestFilter)}
      options={Object.entries(t.filters)
        .filter(([key]) => key !== 'all')
        .map(([key, label]) => ({
          value: key,
          label: `${label}${isMobile && key === value ? ` (${count})` : ''}`,
        }))}
    />
  )
}

export function GuestListSearch({
  query,
  onQueryChange,
  isOpen,
  onOpenChange,
}: {
  query: string
  onQueryChange: (query: string) => void
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
}): React.JSX.Element {
  const inputRef = useRef<HTMLInputElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const hasOpened = useRef(false)
  useEffect(() => {
    if (isOpen) {
      hasOpened.current = true
      inputRef.current?.focus()
    } else if (hasOpened.current) {
      triggerRef.current?.focus()
    }
  }, [isOpen])
  const close = (): void => {
    onQueryChange('')
    onOpenChange(false)
  }
  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={t.search}
        aria-expanded={isOpen}
        onClick={() => onOpenChange(true)}
        className="absolute right-[15px] top-[13px] cursor-pointer text-primary focus-visible:outline-2"
      >
        <span className="relative block h-[24px] w-[23px]" aria-hidden="true">
          <Image
            src="/guests/list/search-circle.svg"
            alt=""
            width={18.6957}
            height={18.709}
            className="absolute left-0 top-0"
          />
          <Image
            src="/guests/list/search-handle.svg"
            alt=""
            width={7.67764}
            height={7.68265}
            className="absolute right-0 bottom-0"
          />
        </span>
      </button>
      {isOpen && (
        <div
          className="guest-list-search absolute inset-x-0 top-0 z-20 h-[64px] bg-white px-[15px] pt-[10px]"
          role="search"
        >
          <div className="flex h-10 items-center gap-2 rounded-[25px] border border-[#8a8a8a] px-5">
            <input
              ref={inputRef}
              aria-label={t.search}
              placeholder={t.searchPlaceholder}
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') close()
              }}
              className="min-w-0 flex-1 bg-transparent text-[14px] outline-none"
            />
            <button
              type="button"
              aria-label={t.closeSearch}
              onClick={close}
              className="flex size-6 cursor-pointer items-center justify-center text-primary focus-visible:outline-2"
            >
              <Image src="/guests/list/close-search.svg" alt="" width={15} height={15} />
            </button>
          </div>
        </div>
      )}
    </>
  )
}

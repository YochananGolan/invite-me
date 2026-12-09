'use client'

import Image from 'next/image'
import { useEffect, useId, useRef } from 'react'
import { he } from '@/i18n/he'
import { cn } from '@/lib/utils'

const t = he.guestList

interface GuestDesktopSearchProps {
  query: string
  onQueryChange: (query: string) => void
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
}

export function GuestDesktopSearch({
  query,
  onQueryChange,
  isOpen,
  onOpenChange,
}: GuestDesktopSearchProps): React.JSX.Element {
  const inputId = useId()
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
    <div className={cn('guest-desktop-search', isOpen && 'is-open')}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={t.search}
        aria-expanded={isOpen}
        aria-controls={isOpen ? inputId : undefined}
        onClick={() => onOpenChange(true)}
        className="inline-flex h-10 cursor-pointer items-center gap-[10px] whitespace-nowrap rounded text-[18px] text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
      >
        <span className="relative block h-7 w-[27.103px] shrink-0" aria-hidden="true">
          <Image
            src="/guests/list/desktop-search-circle.svg"
            alt=""
            width={23.6346}
            height={23.6515}
            className="absolute -left-[0.632px] -top-[0.632px] max-w-none"
          />
          <Image
            src="/guests/list/desktop-search-handle.svg"
            alt=""
            width={9.70589}
            height={9.71222}
            className="absolute left-[18.029px] top-[18.92px] max-w-none"
          />
        </span>
        <span className="[text-box-trim:trim-both] [text-box-edge:cap_alphabetic]">
          {t.searchAction}
        </span>
      </button>
      {isOpen && (
        <div
          role="search"
          className="guest-desktop-search-field flex h-10 items-center gap-2 rounded-[25px] border border-primary/40 bg-white px-4 shadow-sm focus-within:ring-2 focus-within:ring-primary/20"
        >
          <input
            id={inputId}
            ref={inputRef}
            type="search"
            dir="auto"
            aria-label={t.search}
            placeholder={t.searchPlaceholder}
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault()
                close()
              }
            }}
            className="min-w-0 flex-1 bg-transparent text-base text-black outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          <button
            type="button"
            onClick={close}
            aria-label={t.closeSearch}
            className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded text-primary focus-visible:outline-2 focus-visible:outline-primary"
          >
            <Image src="/guests/list/close-search.svg" alt="" width={15} height={15} />
          </button>
        </div>
      )}
    </div>
  )
}

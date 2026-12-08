'use client'

import Image from 'next/image'
import { useEffect, useId, useRef, useState } from 'react'
import { he } from '@/i18n/he'
import type { AddGuestMethod } from './use-guest-addition'

const methods: { key: AddGuestMethod; label: string }[] = [
  { key: 'manual', label: he.guestCreation.manual },
  { key: 'excel', label: he.guestCreation.excel },
  { key: 'whatsapp', label: he.guestCreation.whatsapp },
]

export function GuestAddLauncher({
  onSelect,
  isMobile = false,
}: {
  onSelect: (method: AddGuestMethod) => void
  isMobile?: boolean
}): React.JSX.Element {
  const [isOpen, setIsOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const id = useId()
  useEffect(() => {
    if (!isOpen) return
    menuRef.current?.querySelector<HTMLButtonElement>('button')?.focus()
    const outside = (event: PointerEvent): void => {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false)
    }
    const escape = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setIsOpen(false)
        buttonRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [isOpen])
  return (
    <div
      ref={rootRef}
      className={
        isMobile
          ? 'guest-add-floating fixed right-[15px] bottom-[59px] z-40 md:hidden'
          : 'relative flex items-center'
      }
    >
      <button
        ref={buttonRef}
        type="button"
        aria-label={isMobile ? he.guestCreation.actions : he.appShell.inviteGuests}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={id}
        onClick={() => setIsOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            setIsOpen(true)
          }
        }}
        className={
          isMobile
            ? 'relative block size-[45px] cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
            : 'inline-flex cursor-pointer items-center gap-[10px] text-[18px] text-primary focus-visible:outline-2 focus-visible:outline-primary'
        }
      >
        {isMobile ? (
          <Image
            src="/guests/menu/creation-add.png"
            alt=""
            width={53}
            height={53}
            className={`absolute top-[-3px] left-[-4px] max-w-none transition-transform ${isOpen ? '-rotate-45' : ''}`}
          />
        ) : (
          <>
            <Image src="/dashboard/invite.svg" alt="" width={30} height={29} />
            <span className="[text-box-trim:trim-both] [text-box-edge:cap_alphabetic]">
              {he.appShell.inviteGuests}
            </span>
          </>
        )}
      </button>
      {isOpen && (
        <div
          ref={menuRef}
          id={id}
          role="menu"
          aria-label={he.appShell.inviteGuests}
          dir="rtl"
          onBlur={(event) => {
            if (!rootRef.current?.contains(event.relatedTarget as Node | null)) setIsOpen(false)
          }}
          onKeyDown={(event) => {
            const items = [
              ...(menuRef.current?.querySelectorAll<HTMLButtonElement>('button') ?? []),
            ]
            const current = items.indexOf(document.activeElement as HTMLButtonElement)
            const next =
              event.key === 'ArrowDown'
                ? (current + 1) % items.length
                : event.key === 'ArrowUp'
                  ? (current + items.length - 1) % items.length
                  : event.key === 'Home'
                    ? 0
                    : event.key === 'End'
                      ? items.length - 1
                      : null
            if (next !== null) {
              event.preventDefault()
              items[next]?.focus()
            }
          }}
          className={`absolute right-0 z-40 flex w-[177px] flex-col gap-[10px] rounded-b-[4px] bg-primary p-[10px] text-white ${isMobile ? 'bottom-[49px]' : 'top-[calc(100%+6px)]'}`}
        >
          {methods.map((item) => (
            <button
              role="menuitem"
              key={item.key}
              type="button"
              onClick={() => {
                setIsOpen(false)
                onSelect(item.key)
              }}
              className="flex cursor-pointer items-center gap-[5px] whitespace-nowrap text-[16px] leading-[24px] focus-visible:outline-1 focus-visible:outline-white"
            >
              <span
                aria-hidden="true"
                className="relative flex size-[19px] shrink-0 items-center justify-center rounded-full border border-white"
              >
                <Image src="/guests/menu/plus.svg" alt="" width={10} height={10} />
              </span>
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

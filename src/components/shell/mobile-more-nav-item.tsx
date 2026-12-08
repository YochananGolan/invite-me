'use client'

import * as React from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import Link from 'next/link'
import Image from 'next/image'
import { he } from '@/i18n/he'
import { useBreakpoint } from '@/hooks/use-breakpoint'
import { APP_NAV_ITEMS, SIDEBAR_NAV_ITEMS } from './nav-items'
import { resolveActiveNavKey } from './use-active-nav-item'

export const MORE_NAV_ITEMS = SIDEBAR_NAV_ITEMS.filter(
  (item) => !APP_NAV_ITEMS.some((tab) => tab.key === item.key),
)

interface MobileMoreNavItemProps {
  children: React.ReactNode
  className: string
  pathname: string | null
  onOpenChange?: (isOpen: boolean) => void
}

export function MobileMoreNavItem({
  children,
  className,
  pathname,
  onOpenChange,
}: MobileMoreNavItemProps): React.JSX.Element {
  const [isOpen, setIsOpen] = React.useState(false)
  const { isDesktop } = useBreakpoint()
  const changeOpen = React.useCallback(
    (open: boolean) => {
      setIsOpen(open)
      onOpenChange?.(open)
    },
    [onOpenChange],
  )
  React.useEffect(() => {
    if (isDesktop && isOpen) changeOpen(false)
  }, [isDesktop, isOpen, changeOpen])
  const icons: Record<string, { src: string; width: number }> = {
    pastEvents: { src: '/nav/more-past.svg', width: 17 },
    guides: { src: '/nav/more-guides.svg', width: 27 },
    help: { src: '/nav/more-help.svg', width: 18 },
  }
  return (
    <Dialog.Root modal={false} open={isOpen && !isDesktop} onOpenChange={changeOpen}>
      <Dialog.Trigger className={className}>{children}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Content
          dir="rtl"
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-[49px] z-40 flex h-[50px] items-center justify-between border-b border-danger bg-white px-[15px] outline-none md:hidden"
        >
          <Dialog.Title className="sr-only">{he.header.nav.app.more}</Dialog.Title>
          {MORE_NAV_ITEMS.map((item) => {
            const icon = icons[item.key]
            return (
              <Dialog.Close key={item.key} asChild>
                <Link
                  href={item.href}
                  aria-current={
                    resolveActiveNavKey(MORE_NAV_ITEMS, pathname) === item.key ? 'page' : undefined
                  }
                  className="flex min-h-10 items-center gap-[10px] whitespace-nowrap text-[14px] leading-normal text-primary focus-visible:outline-2 focus-visible:outline-primary"
                >
                  {icon && <Image src={icon.src} alt="" width={icon.width} height={18} />}
                  {item.key === 'guides' ? he.header.nav.guidesMobile : item.label}
                </Link>
              </Dialog.Close>
            )
          })}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

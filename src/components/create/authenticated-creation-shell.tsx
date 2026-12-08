'use client'

import type { ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'

import { EventProgressSteps } from './event-progress-steps'
import { BrandLogo } from '@/components/base/brand-logo'
import { Button } from '@/components/base/button'
import { Toaster } from '@/components/base/toaster'
import { useLogout } from '@/components/shell/use-logout'
import { he } from '@/i18n/he'
import { cn } from '@/lib/utils'
import { MobileBottomNav } from '@/components/shell/mobile-tab-bar'

interface AuthenticatedCreationShellProps {
  title: string
  currentStep: 3 | 4
  children: ReactNode
  contentClassName?: string
  isComplete?: boolean
}

/** Authentication protects creation data; cabinet navigation starts after completion. */
export function AuthenticatedCreationShell({
  title,
  currentStep,
  children,
  contentClassName,
  isComplete = false,
}: AuthenticatedCreationShellProps): React.JSX.Element {
  const logout = useLogout()
  const isGuestStep = currentStep === 3
  return (
    <div dir="rtl" className="relative isolate min-h-screen overflow-x-clip bg-white">
      <div
        aria-hidden="true"
        className="public-page-backdrop pointer-events-none absolute inset-x-0 top-0 h-[102px] md:h-[544px]"
      />
      <header
        className={cn('relative border-b border-neutral-300', isGuestStep && 'md:border-b-0')}
      >
        <div className="mx-auto flex h-[50px] max-w-[1570px] items-center justify-between px-[15px] md:h-[90px] md:px-8">
          <div className="flex items-center gap-[9px] md:gap-[15px]">
            <div className="md:hidden">
              <BrandLogo size={44} />
            </div>
            <div className="hidden md:block">
              <BrandLogo size={73} />
            </div>
            <div className="flex flex-col items-start gap-2">
              <p className="text-[12px] leading-[1.1] md:text-[20px]">
                {he.header.tagline.map((line) => (
                  <span key={line} className="block">
                    {line}
                  </span>
                ))}
              </p>
              {!isComplete && !isGuestStep && (
                <nav
                  aria-label={he.header.breadcrumbHome}
                  className="hidden items-center gap-[7px] text-[clamp(10px,0.735vw,14px)] leading-none md:flex"
                >
                  <Link href="/" className="text-primary">
                    {he.header.breadcrumbHome}
                  </Link>
                  <span aria-hidden="true" className="text-primary">
                    ›
                  </span>
                  <span className="text-neutral-900">{title}</span>
                </nav>
              )}
            </div>
          </div>
          <Button
            variant="outline"
            onClick={() => void logout()}
            className="hidden h-10 w-[110px] px-0 py-0 md:flex"
          >
            {he.appShell.logout}
          </Button>
          <button
            type="button"
            onClick={() => void logout()}
            aria-label={he.appShell.logout}
            className="text-primary md:hidden"
          >
            <Image src="/nav/mobile-user.svg" alt="" width={24} height={24} />
          </button>
        </div>
      </header>
      <main
        className={cn(
          'relative mx-auto w-full pb-6 pt-5 md:px-8',
          isGuestStep
            ? 'max-w-[1634px] px-[15px] pb-[120px] md:pt-4 md:pb-[100px]'
            : 'max-w-[1570px] px-4',
          contentClassName,
        )}
      >
        {isGuestStep && (
          <nav
            aria-label={he.header.breadcrumbHome}
            className="mb-[15px] hidden items-center gap-[7px] border-b border-neutral-300 pb-[15px] font-assistant text-[14px] leading-none md:flex"
          >
            <Link href="/" className="text-primary">
              {he.header.breadcrumbHome}
            </Link>
            <Image src="/guests/breadcrumb-arrow.svg" alt="" width={6} height={16} />
            <Link href="/management-tools">{he.header.nav.managementTools}</Link>
          </nav>
        )}
        {!isComplete && (
          <div
            className={cn(
              'flex flex-col gap-5 border-b pb-5 md:flex-row md:flex-wrap md:items-center md:justify-between min-[1100px]:flex-nowrap',
              isGuestStep ? 'border-neutral-600 md:border-neutral-300' : 'border-neutral-300',
            )}
          >
            <h1 className="shrink-0 whitespace-nowrap text-right text-[clamp(12px,4vw,16px)] font-medium text-danger md:text-[clamp(14px,1.3vw,22px)]">
              {title}
              <span
                aria-hidden="true"
                className="mt-[5px] block h-px w-[30px] bg-primary md:hidden"
              />
            </h1>
            <EventProgressSteps currentStep={currentStep} isGuestCreation={isGuestStep} />
          </div>
        )}
        {children}
      </main>
      {isGuestStep && <MobileBottomNav variant="public" activeKeyOverride="home" />}
      <Toaster />
    </div>
  )
}

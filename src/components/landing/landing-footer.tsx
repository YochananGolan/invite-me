import Image from 'next/image'
import Link from 'next/link'

import { FooterLogoBadge } from './footer-logo-badge'
import { he } from '@/i18n/he'
import { ROUTES } from '@/components/shell/nav-items'
import type { EventType } from '@/domain/event-types'
import { TermsDialogLink } from '@/components/auth/terms-dialog-link'

/**
 * LandingFooter — public landing footer (Figma file cVa2UIEga92Q2Y3lV2oX8f,
 * node 754-10542).
 *
 * Desktop Figma layout: three unheaded link groups from left to right, then
 * the Meet badge on the right. The chevrons and red mark are exported assets;
 * the blue wordmark is Kaushan Script, positioned over the mark.
 *
 * All visible strings come from he.footer; the chevron/M mark are the real
 * exported Figma SVGs under /landing/.
 */

const FOOTER_GROUP_WIDTHS = ['w-[179px]', 'w-[128px]', 'w-[175px]'] as const

type FooterLinkId = (typeof he.footer.linkGroups)[number]['links'][number]['id']

function createEventLink(type: EventType): string {
  return `${ROUTES.create}?type=${encodeURIComponent(type)}`
}

const FOOTER_DESTINATIONS: Record<FooterLinkId, string | null> = {
  bachelor: `${ROUTES.home}#event-types`,
  conference: createEventLink('אירוע עסקי'),
  launch: createEventLink('אירוע עסקי'),
  teamDay: createEventLink('אירוע עסקי'),
  training: createEventLink('אירוע עסקי'),
  wedding: createEventLink('חתונה'),
  henna: createEventLink('חינה'),
  brita: createEventLink('בריתה'),
  mitzvah: createEventLink('בר מצווה'),
  birthday: createEventLink('יום הולדת'),
  tools: ROUTES.managementTools,
  prices: ROUTES.prices,
  blog: ROUTES.blog,
  contact: ROUTES.contact,
  terms: null,
}

export interface LandingFooterProps {
  hasTopSpacing?: boolean
}

export function LandingFooter({ hasTopSpacing = true }: LandingFooterProps) {
  return (
    <footer className={`w-full bg-white pb-0 md:pb-[50px] ${hasTopSpacing ? 'md:mt-[120px]' : ''}`}>
      <div className="flex flex-col items-center gap-[50px]">
        <div className="h-px w-full bg-danger" />
        <div
          dir="ltr"
          className="page-container flex max-w-[1120px] flex-col-reverse items-center gap-10 md:h-[155px] md:flex-row md:items-start md:justify-between md:gap-0"
        >
          {he.footer.linkGroups.map((group, index) => (
            <nav
              key={group.label}
              dir="ltr"
              aria-label={group.label}
              className={`flex flex-col ${FOOTER_GROUP_WIDTHS[index]}`}
            >
              <ul className="flex flex-col gap-[10px]">
                {group.links.map((link) => {
                  const href = FOOTER_DESTINATIONS[link.id]
                  const content = (
                    <>
                      <span dir="rtl">{link.label}</span>
                      <Image
                        src="/landing/footer-chevron.svg"
                        alt=""
                        aria-hidden="true"
                        width={6}
                        height={10}
                      />
                    </>
                  )
                  const className =
                    'flex w-full items-center justify-end gap-[3px] text-[14px] text-neutral-900'
                  return (
                    <li key={link.id} className="w-full">
                      {link.id === 'terms' ? (
                        <TermsDialogLink
                          className={`${className} cursor-pointer transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-primary`}
                        >
                          {content}
                        </TermsDialogLink>
                      ) : href ? (
                        <Link
                          href={href}
                          className={`${className} transition-colors hover:text-primary`}
                        >
                          {content}
                        </Link>
                      ) : (
                        <span className={className}>{content}</span>
                      )}
                    </li>
                  )
                })}
              </ul>
            </nav>
          ))}
          <FooterLogoBadge />
        </div>
        <div className="h-px w-full bg-neutral-300" />
        <p dir="ltr" className="w-full text-center text-[14px] text-neutral-900">
          {he.footer.copyright}
        </p>
      </div>
    </footer>
  )
}

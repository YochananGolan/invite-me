import Image from 'next/image'

import { he } from '@/i18n/he'
import { HeroArtwork } from '@/components/landing/hero-artwork'

/**
 * LandingHero — hero band BODY (Figma file cVa2UIEga92Q2Y3lV2oX8f, desktop node
 * 754-10404/754-10616, mobile node 843-7979/791-883).
 *
 * The shared PublicNav (DesktopTopNav md+ / PublicMobileTopBar <md) owns the
 * top navigation and the mobile slogan header; this component renders only the
 * hero BODY that overlaps the landing navigation on wide desktop screens:
 *   - Desktop (md+): the text column follows Figma 754-10404, while the
 *     layered couple, badge and mark follow 754-10616. At tablet widths the
 *     same content sits below navigation without scaling its typography.
 *   - Mobile (<md): the PublicMobileTopBar already shows the slogan + price +
 *     Meet badge, so the hero body collapses to nothing extra on mobile; the
 *     next visible block is the stepper. This matches the mobile frame 791-761,
 *     whose first content under the header is the section title + stepper.
 *
 * All strings come from he.hero; icons/photo/logo are the real exported Figma assets
 * under /landing/.
 */

// Feature-row icon file per he.hero.features[i].icon (real Figma SVG exports).
// Keyed by the exact he.hero icon union so the lookup is total (no undefined).
type HeroFeatureIcon = (typeof he.hero.features)[number]['icon']
const FEATURE_ICON: Record<HeroFeatureIcon, string> = {
  editor: '/landing/feature-editor.svg',
  guests: '/landing/feature-guests.svg',
  send: '/landing/feature-send.svg',
  rsvp: '/landing/feature-rsvp.svg',
  archive: '/landing/feature-archive.svg',
}

const FEATURE_ICON_SIZE: Record<
  HeroFeatureIcon,
  { frameWidth: number; imageWidth: number; imageHeight: number }
> = {
  editor: { frameWidth: 38, imageWidth: 38, imageHeight: 38 },
  guests: { frameWidth: 58.7, imageWidth: 60.7, imageHeight: 40 },
  send: { frameWidth: 59.966, imageWidth: 61.966, imageHeight: 40 },
  rsvp: { frameWidth: 32.396, imageWidth: 34.396, imageHeight: 40 },
  archive: { frameWidth: 36.964, imageWidth: 38.964, imageHeight: 40 },
}

export function LandingHero() {
  return (
    <section
      className="page-container pointer-events-none relative z-50 hidden h-[320px] md:block min-[1366px]:h-[clamp(320px,23.4375vw,450px)] min-[1200px]:-mt-[88px] min-[1200px]:min-h-[calc(clamp(97px,8.073vw,155px)+268px)]"
      aria-label={he.hero.heading.join(' ')}
    >
      {/* The Figma desktop positions are retained at 1920px; intermediate widths
          reflow without scaling the text or controls as a single bitmap. */}
      <div
        className="absolute bottom-0 left-[11px] top-8 flex w-[calc(100%-clamp(280px,33.125vw,636px)-24px)] max-w-[870px] flex-col items-end gap-[18px] min-[1200px]:top-[clamp(97px,8.073vw,155px)]"
        dir="ltr"
      >
        <div className="flex flex-col items-end gap-[12px] min-[1200px]:gap-[22px]">
          <h1
            dir="rtl"
            className="text-right text-[clamp(24px,1.823vw,35px)] font-medium leading-normal text-danger"
          >
            {he.hero.heading.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </h1>
          <span className="h-[2px] w-[86px] bg-primary" aria-hidden="true" />
        </div>

        <ul
          dir="rtl"
          className="grid w-full grid-cols-3 gap-x-2 gap-y-3 min-[1200px]:flex min-[1200px]:items-center min-[1200px]:justify-between"
        >
          {he.hero.features.map((feature) => (
            <li
              key={feature.icon}
              dir="ltr"
              className="flex min-w-0 items-center justify-end gap-[6px] min-[1200px]:gap-[10px]"
            >
              <span className="flex flex-col items-end text-right text-[clamp(12px,0.833vw,16px)] leading-[18px] text-neutral-900">
                {feature.lines.map((line) => (
                  <span key={line} className="block">
                    {line}
                  </span>
                ))}
              </span>
              <span
                className="relative h-[38px] shrink-0"
                style={{ width: FEATURE_ICON_SIZE[feature.icon].frameWidth }}
              >
                <Image
                  src={FEATURE_ICON[feature.icon]}
                  alt=""
                  aria-hidden="true"
                  width={FEATURE_ICON_SIZE[feature.icon].imageWidth}
                  height={FEATURE_ICON_SIZE[feature.icon].imageHeight}
                  className={`absolute max-w-none ${feature.icon === 'editor' ? 'left-0 top-0' : '-left-px -top-px'}`}
                />
              </span>
            </li>
          ))}
        </ul>
        <span
          className="-mb-[18px] h-px w-full bg-neutral-300 min-[1200px]:w-[calc(100%+38px)]"
          aria-hidden="true"
        />
        <p
          dir="rtl"
          className="flex min-h-[64px] w-full flex-1 items-center justify-start py-4 text-right text-[16px] font-medium text-neutral-900"
        >
          {he.hero.price}
        </p>
      </div>

      <HeroArtwork
        idPrefix="desktop-hero-artwork"
        className="absolute right-0 top-[-88px] aspect-[636/474] h-auto w-[clamp(280px,33.125vw,636px)] min-[1200px]:top-0"
      />
    </section>
  )
}

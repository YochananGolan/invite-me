import Image from 'next/image'

import { he } from '@/i18n/he'

/**
 * InfoSections — the two marketing info blocks below the grid (Figma file
 * cVa2UIEga92Q2Y3lV2oX8f, desktop node 754-10489, mobile node 791-829/791-854).
 *
 * Wide desktop (1600px+): two blocks side by side in one 1570px row —
 *   - physical RIGHT: "3 צעדים פשוטים לאירוע מושלם" (3 steps: תגדירו עיצוב /
 *     תוסיפו אורחים / תשלחו הזמנה) + the laptop photo (info-steps.webp).
 *   - physical LEFT: "הכל בשליטה" (3 features: ניהול אורחים / סקרי RSVP חכמים /
 *     הבטחת מידע) + the man-with-tablet photo (info-control.webp).
 * Desktop and tablet keep both blocks in one row. Mobile (<md):
 * each block stacks (red title → full-width photo → feature list),
 * matching the mobile frame order (791-829 then 791-854).
 *
 * Each feature row is an icon in a 90px badge with Figma's 5px inside stroke
 * and 1px/4px dash pattern + title + body ending in an underlined "צפייה בסרטון" link.
 * All strings come from he.info; icons/photos are the real exported Figma assets.
 */

// Dashed-circle icon badge → real Tools SVG under /landing/tool-*.svg. Keyed by
// the exact he.info icon union (control + steps) so the lookup is total.
type ToolIcon =
  (typeof he.info.control.features)[number]['icon'] | (typeof he.info.steps.items)[number]['icon']
const TOOL_ICON: Record<ToolIcon, string> = {
  settings: '/landing/tool-settings.svg',
  report: '/landing/tool-report.svg',
  security: '/landing/tool-security.svg',
  design: '/landing/tool-design.svg',
  guests: '/landing/tool-guests.svg',
  send: '/landing/tool-send.svg',
}

interface InfoFeature {
  icon: ToolIcon
  title: string
  description: string
  titleMarker?: string
}

// A single feature row: right-aligned text column + dashed-circle icon badge.
function FeatureRow({ feature }: { feature: InfoFeature }) {
  return (
    <li dir="ltr" className="flex items-center justify-end gap-[clamp(8px,1vw,15px)]">
      <div
        dir="rtl"
        className="flex flex-1 flex-col items-end gap-[5px] md:gap-[3px] min-[1200px]:gap-[5px] text-right text-black"
      >
        <p className="w-full text-[16px] font-medium md:text-[clamp(11px,1.1vw,18px)] md:leading-[1.35]">
          {feature.title}
          {feature.titleMarker ? (
            <span className="ms-2 text-[14px] md:text-[clamp(9px,0.875vw,14px)] font-normal text-neutral-600">
              {feature.titleMarker}
            </span>
          ) : null}
        </p>
        <p className="w-full text-[14px] md:text-[clamp(9px,1vw,16px)] md:leading-[1.4]">
          {feature.description} {/* placeholder: no video route yet */}
          <a href="#" className="underline hover:text-primary">
            {he.info.watchVideo}
          </a>
        </p>
      </div>
      <span className="relative flex size-[90px] md:size-[clamp(44px,5.625vw,90px)] shrink-0 items-center justify-center overflow-hidden rounded-full">
        <svg
          aria-hidden="true"
          className="absolute inset-0 size-full"
          viewBox="0 0 90 90"
          fill="none"
        >
          <circle cx="45" cy="45" r="42.5" stroke="#e0e0e0" strokeWidth="5" strokeDasharray="1 4" />
        </svg>
        <Image
          src={TOOL_ICON[feature.icon]}
          alt=""
          aria-hidden="true"
          width={49}
          height={49}
          className="h-auto w-[54.444%] object-contain"
        />
      </span>
    </li>
  )
}

// A block title: red right-aligned heading + short blue underline.
function BlockTitle({ children }: { children: React.ReactNode }) {
  return (
    <div dir="ltr" className="flex w-full flex-col items-end gap-[10px]">
      <h2
        dir="rtl"
        className="w-full text-right text-[16px] font-medium text-danger md:text-[clamp(14px,1.4vw,20px)]"
      >
        {children}
      </h2>
      <span className="h-px w-[40px] bg-primary md:w-[50px]" aria-hidden="true" />
    </div>
  )
}

export function InfoSections() {
  return (
    <section
      dir="ltr"
      className="page-container-from-tablet flex flex-col items-stretch justify-between gap-[30px] pt-[30px] md:mt-[70px] md:flex-row-reverse md:items-start md:gap-[clamp(20px,3vw,60px)] md:py-0 min-[1600px]:mt-[120px]"
    >
      {/* Block: "3 צעדים פשוטים" — steps + laptop photo (physical RIGHT). */}
      <div className="flex flex-col gap-[20px] md:min-w-0 md:flex-1 md:flex-row md:items-start md:h-[calc(clamp(110px,17vw,283px)*410/283)] md:gap-[clamp(12px,2vw,40px)]">
        <div
          dir="rtl"
          className="flex w-full flex-col gap-[20px] md:h-full md:min-h-0 md:max-w-[400px] md:flex-1 md:gap-[clamp(1px,calc(8vw-62px),40px)]"
        >
          <div className="px-[15px] md:px-0">
            <BlockTitle>{he.info.steps.heading}</BlockTitle>
          </div>
          {/* Mobile photo: full-width band directly under the title. */}
          <div className="relative aspect-[9/5] w-full overflow-hidden bg-neutral-200 md:hidden">
            <Image
              src="/landing/info-laptop-mobile.webp"
              alt={he.info.steps.photoAlt}
              width={2020}
              height={1992}
              sizes="100vw"
              className="block size-full object-cover object-[center_73%] scale-x-[-1]"
            />
          </div>
          <ul className="flex flex-col gap-[25px] px-[15px] md:min-h-0 md:flex-1 md:justify-between md:gap-0 md:px-0">
            {he.info.steps.items.map((item) => (
              <FeatureRow key={item.title} feature={item} />
            ))}
          </ul>
        </div>
        {/* Desktop photo: rounded container beside the text (Figma 754-10540). */}
        <div className="relative hidden aspect-[283/410] w-[clamp(110px,17vw,283px)] shrink-0 overflow-hidden rounded-br-[50px] rounded-tl-[50px] bg-neutral-200 md:block">
          <Image
            src="/landing/info-control.webp"
            alt={he.info.steps.photoAlt}
            fill
            sizes="(min-width: 1665px) 283px, 17vw"
            className="object-cover"
          />
        </div>
      </div>

      {/* Block: "הכל בשליטה" — control features + man photo (physical LEFT). */}
      <div className="flex flex-col gap-[20px] md:min-w-0 md:flex-1 md:flex-row md:items-start md:h-[calc(clamp(110px,17vw,283px)*410/283)] md:gap-[clamp(12px,2vw,40px)]">
        <div
          dir="rtl"
          className="flex w-full flex-col gap-[20px] md:h-full md:min-h-0 md:max-w-[400px] md:flex-1 md:gap-[clamp(1px,calc(8vw-62px),40px)]"
        >
          <div className="px-[15px] md:px-0">
            <BlockTitle>{he.info.control.heading}</BlockTitle>
          </div>
          <div className="relative aspect-[9/5] w-full overflow-hidden bg-neutral-200 md:hidden">
            <Image
              src="/landing/info-manager-mobile.webp"
              alt={he.info.control.photoAlt}
              width={2551}
              height={1578}
              sizes="100vw"
              className="block size-full object-cover object-center"
            />
          </div>
          <ul className="flex flex-col gap-[25px] px-[15px] md:min-h-0 md:flex-1 md:justify-between md:gap-0 md:px-0">
            {he.info.control.features.map((feature) => (
              <FeatureRow key={feature.title} feature={feature} />
            ))}
          </ul>
        </div>
        <div className="relative hidden aspect-[283/410] w-[clamp(110px,17vw,283px)] shrink-0 overflow-hidden rounded-br-[50px] rounded-tl-[50px] bg-neutral-200 md:block">
          <Image
            src="/landing/info-steps.webp"
            alt={he.info.control.photoAlt}
            fill
            sizes="(min-width: 1665px) 283px, 17vw"
            className="object-cover"
          />
        </div>
      </div>
    </section>
  )
}

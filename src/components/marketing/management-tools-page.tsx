import Image from 'next/image'

import { MarketingPageLayout } from './marketing-page-layout'
import { he } from '@/i18n/he'

const iconSources = {
  archive: '/management-tools/icons/archive.svg',
  design: '/management-tools/icons/design.svg',
  excel: '/management-tools/icons/excel.svg',
  food: '/management-tools/icons/food.svg',
  guests: '/management-tools/icons/guests.svg',
  map: '/management-tools/icons/map.svg',
  report: '/management-tools/icons/report.svg',
  send: '/management-tools/icons/send.svg',
  whatsapp: '/management-tools/icons/whatsapp.svg',
} as const

type ToolIcon = keyof typeof iconSources

// The mobile Figma frame presents the same tools in a task-flow order, while
// the desktop three-column layout keeps its approved source order.
const MOBILE_TOOL_ORDER = [
  'order-3',
  'order-2',
  'order-1',
  'order-6',
  'order-5',
  'order-4',
  'order-9',
  'order-8',
  'order-7',
] as const

function ManagementToolCard({
  icon,
  lines,
  className,
}: {
  icon: ToolIcon
  lines: readonly string[]
  className: string
}) {
  return (
    <li
      className={`flex min-h-[50px] flex-row-reverse items-center gap-[15px] text-right md:min-h-[90px] md:gap-4 ${className}`}
    >
      <span className="flex flex-1 flex-col text-base leading-[18px] md:leading-normal text-black md:text-lg">
        {lines.map((line) => (
          <span key={line}>{line}</span>
        ))}
      </span>
      <span className="relative flex size-[50px] shrink-0 items-center justify-center overflow-hidden rounded-full md:size-[90px]">
        <svg
          aria-hidden="true"
          className="absolute inset-0 hidden size-full md:block"
          viewBox="0 0 90 90"
          fill="none"
        >
          <circle cx="45" cy="45" r="42.5" stroke="#e0e0e0" strokeWidth="5" strokeDasharray="1 4" />
        </svg>
        <svg
          aria-hidden="true"
          className="absolute inset-0 size-full md:hidden"
          viewBox="0 0 50 50"
          fill="none"
        >
          <circle cx="25" cy="25" r="23.5" stroke="#e0e0e0" strokeWidth="3" strokeDasharray="1 4" />
        </svg>
        <Image
          src={`/management-tools/icons/mobile/${icon}.svg`}
          alt=""
          aria-hidden="true"
          width={34}
          height={34}
          className="h-auto max-h-[34px] w-auto max-w-[34px] md:hidden"
        />
        <Image
          src={iconSources[icon]}
          alt=""
          aria-hidden="true"
          width={62}
          height={51}
          className="hidden h-auto w-auto md:block md:max-h-[51px] md:max-w-[62px]"
        />
      </span>
    </li>
  )
}

export function ManagementToolsPage(): React.JSX.Element {
  return (
    <MarketingPageLayout>
      <section
        aria-labelledby="management-tools-heading"
        className="page-container-from-tablet pb-[30px] pt-0 md:pb-[50px] md:pt-[50px]"
      >
        <div className="mb-[30px] hidden flex-col items-start gap-2.5 md:flex">
          <h1
            id="management-tools-heading"
            className="w-full text-right text-xl font-medium text-[#c70700]"
          >
            {he.managementTools.heading}
          </h1>
          <span aria-hidden="true" className="h-px w-[30px] bg-primary" />
        </div>

        <div className="flex flex-col gap-0 min-[1200px]:flex-row min-[1200px]:items-start min-[1200px]:gap-[50px]">
          <div className="order-1 w-full md:mx-auto md:max-w-[352px] min-[1200px]:mx-0 min-[1200px]:shrink-0">
            <div className="relative h-[200px] overflow-hidden bg-[#e0e0e0] md:h-[330px] md:rounded-br-[50px] md:rounded-tl-[50px]">
              <Image
                src="/management-tools/management-tools-photo.png"
                alt={he.managementTools.imageAlt}
                width={2020}
                height={1992}
                sizes="(min-width: 768px) 352px, 100vw"
                className="absolute left-[-27px] top-[-147px] h-[404px] w-[410px] max-w-none scale-x-[-1] md:hidden"
              />
              <Image
                src="/management-tools/management-tools-photo.png"
                alt=""
                aria-hidden="true"
                width={2020}
                height={1992}
                sizes="352px"
                className="absolute left-[-72.66px] top-[-150.55px] hidden h-[505.55px] w-[512.66px] max-w-none scale-x-[-1] object-cover md:block"
              />
            </div>
          </div>

          <ul className="order-2 grid w-full grid-cols-1 gap-x-10 gap-y-5 px-[15px] pt-[25px] md:grid-cols-3 md:gap-y-[30px] md:px-0 min-[1200px]:min-w-0 min-[1200px]:flex-1 min-[1200px]:pt-0">
            {he.managementTools.tools.map((tool, index) => (
              <ManagementToolCard
                key={tool.lines.join('-')}
                icon={tool.icon}
                lines={tool.lines}
                className={`${MOBILE_TOOL_ORDER[index]} ${index === 7 ? 'h-[90px]' : ''} min-[1200px]:order-none md:h-auto`}
              />
            ))}
          </ul>
        </div>
      </section>
    </MarketingPageLayout>
  )
}

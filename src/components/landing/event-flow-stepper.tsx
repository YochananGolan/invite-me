import Image from 'next/image'

import { he } from '@/i18n/he'
import { cn } from '@/lib/utils'

/**
 * EventFlowStepper — the 4-step progress indicator + section title (Figma file
 * cVa2UIEga92Q2Y3lV2oX8f, desktop node 754-10433/754-10435, mobile node
 * 777-4840/791-778).
 *
 * Layout (RTL): the red section title "אנא בחרו סוג אירוע" with a short blue
 * underline sits at the physical RIGHT; the 4 steps run right→left:
 *   1 בחירת סוג אירוע (active) → 2 עיצוב ההזמנה → 3 הוספת אורחים → 4 שליחת הזמנה.
 * Each step is a pill number badge + label; the active badge is red bg / white
 * text, the rest neutral-200 bg / black text (Figma "Stage number"). Step 1 is
 * aria-current="step". Labels come from he.stepper. The caption sits beside
 * the steps from tablet width, with fluid sizes; phones stack them. Framed
 * top/bottom by full-width 1px dividers (Figma imgLine7).
 */

// Step 1 is the current step in the landing flow.
const ACTIVE_STEP_INDEX = 0

export function EventFlowStepper() {
  return (
    <div className="relative z-20 flex w-full flex-col items-center md:gap-[30px]">
      {/* Top divider (Figma imgLine7, full width). */}
      <span className="hidden h-0 w-full border-t border-[#e0e0e0] md:block" aria-hidden="true" />

      <section
        dir="ltr"
        className="page-container flex flex-col-reverse items-end justify-between gap-[20px] pt-[20px] md:h-[39px] md:flex-row md:items-start md:gap-4 md:pt-0"
      >
        {/* Steps row — physical LEFT on desktop. */}
        <ol
          dir="rtl"
          className="flex h-[35px] w-full max-w-[881px] flex-nowrap items-center justify-between gap-[12px] max-[350px]:gap-[4px] md:ml-[11px] md:w-[calc(100%-clamp(280px,33.125vw,636px)-24px)] md:max-w-[870px] md:min-w-0 md:shrink-0 md:gap-0"
        >
          {he.stepper.labels.map((label, index) => {
            const isActive = index === ACTIVE_STEP_INDEX

            const itemWidthClass = [
              'min-[75rem]:w-[175px]',
              'min-[75rem]:w-[135px]',
              'min-[75rem]:w-[152px]',
              'min-[75rem]:w-[146px]',
            ][index]

            return (
              <li
                key={label}
                aria-current={isActive ? 'step' : undefined}
                className={cn(
                  'flex shrink-0 flex-row-reverse items-center justify-end gap-[4px] max-[350px]:gap-[2px] md:gap-[4px] min-[75rem]:gap-[10px]',
                  itemWidthClass,
                )}
              >
                <span
                  className={cn(
                    'hidden whitespace-nowrap text-[clamp(12px,1.25vw,18px)] md:inline',
                    isActive ? 'font-normal text-danger' : 'font-normal text-neutral-900',
                  )}
                >
                  {label}
                </span>
                <span
                  className={cn(
                    'flex flex-col text-right text-[12px] leading-[12px] md:hidden',
                    ['w-[51px]', 'w-[33px]', 'w-[38px]', 'w-[36px]'][index],
                    isActive ? 'font-medium text-danger' : 'font-normal text-neutral-900',
                  )}
                >
                  {(he.stepper.mobileLabels[index] ?? [label]).map((line) => (
                    <span key={line}>{line}</span>
                  ))}
                </span>
                <span
                  className={cn(
                    'flex h-[30px] min-w-[30px] items-center justify-center rounded-[26px] px-[10px] py-[2px] text-[18px] max-[350px]:h-[24px] max-[350px]:min-w-[24px] max-[350px]:px-[6px] max-[350px]:text-[14px] md:h-[24px] md:min-w-[24px] md:px-[6px] md:text-[14px] min-[75rem]:h-[30px] min-[75rem]:min-w-[30px] min-[75rem]:px-[10px] min-[75rem]:text-[18px]',
                    isActive ? 'bg-danger text-white' : 'bg-neutral-200 text-neutral-900',
                  )}
                >
                  {index + 1}
                </span>
              </li>
            )
          })}
        </ol>

        {/* Section title — physical RIGHT, red, right-aligned, red underline. */}
        <div className="flex w-full flex-col items-end gap-[10px] md:h-[39px] md:w-auto md:shrink-0 min-[93.75rem]:w-[451.5px]">
          <h2 className="whitespace-nowrap text-[16px] font-medium leading-normal text-danger md:text-[clamp(14px,1.3vw,20px)] md:font-semibold md:leading-[29px]">
            {he.stepper.caption}
          </h2>
          <span aria-hidden="true" className="h-[2px] w-[40px] bg-primary md:hidden" />
          <Image
            src="/landing/stepper-underline.svg"
            alt=""
            aria-hidden="true"
            width={50}
            height={1}
            className="hidden h-px w-[50px] md:block"
          />
        </div>
      </section>

      {/* Bottom divider (Figma imgLine7, full width). */}
      <span className="hidden h-0 w-full border-t border-[#e0e0e0] md:block" aria-hidden="true" />
    </div>
  )
}

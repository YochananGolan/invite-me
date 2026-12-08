import Image from 'next/image'
import { cn } from '@/lib/utils'
import { he } from '@/i18n/he'

interface EventProgressStepsProps {
  currentStep: 1 | 2 | 3 | 4
  isGuestCreation?: boolean
}

export function EventProgressSteps({
  currentStep,
  isGuestCreation = false,
}: EventProgressStepsProps): React.JSX.Element {
  return (
    <ol
      dir="rtl"
      aria-label={he.templateSelection.progressAriaLabel}
      className={cn(
        'flex h-[35px] min-w-0 w-full max-w-[698px] items-center justify-between gap-[12px] md:gap-[8px]',
        isGuestCreation ? 'max-[359px]:gap-1' : 'max-[375px]:gap-1',
      )}
    >
      {he.stepper.labels.map((label, index) => {
        const step = index + 1
        const isCurrent = step === currentStep
        const isComplete = step < currentStep

        return (
          <li
            key={label}
            aria-current={isCurrent ? 'step' : undefined}
            className={cn(
              'flex min-w-0 shrink-0 flex-row-reverse items-center justify-end md:gap-[4px] min-[1440px]:gap-[10px]',
              isGuestCreation ? 'gap-1' : 'gap-[6px]',
            )}
          >
            <span
              className={cn(
                'hidden whitespace-nowrap text-[18px] md:inline md:text-[clamp(10px,1.3vw,18px)]',
                isCurrent && 'font-medium text-danger',
                isComplete && 'text-success',
              )}
            >
              {label}
            </span>
            <span
              className={cn(
                'flex min-w-0 text-right text-[12px] leading-[12px] max-[300px]:text-[10px] max-[300px]:leading-[10px] md:hidden',
                ['w-[51px]', 'w-[33px]', 'w-[38px]', 'w-[36px]'][index],
                isCurrent && 'font-medium text-danger',
                isComplete && 'text-success',
              )}
            >
              <span>
                {(he.stepper.mobileLabels[index] ?? [label]).map((line) => (
                  <span key={line} className="block whitespace-nowrap">
                    {line}
                  </span>
                ))}
              </span>
            </span>
            <span
              className={cn(
                'flex items-center justify-center rounded-[26px] text-[18px] md:size-[clamp(24px,2.15vw,30px)] md:min-w-0 md:shrink-0 md:p-0 md:text-[clamp(14px,1.3vw,18px)]',
                isComplete
                  ? isGuestCreation
                    ? 'size-[30px] shrink-0 p-0 max-[359px]:size-6'
                    : 'size-[30px] shrink-0 p-0 max-[375px]:size-[24px]'
                  : isGuestCreation
                    ? 'h-[30px] min-w-[30px] px-[10px] py-[2px] max-[359px]:size-6 max-[359px]:min-w-6 max-[359px]:px-0 max-[359px]:text-sm'
                    : 'h-[30px] min-w-[30px] px-[10px] py-[2px] max-[375px]:size-[24px] max-[375px]:min-w-[24px] max-[375px]:px-0 max-[375px]:text-[14px]',
                isCurrent && 'bg-danger text-white',
                isComplete && 'bg-success text-white',
                !isCurrent && !isComplete && 'bg-neutral-200 text-black',
              )}
            >
              {isComplete && isGuestCreation ? (
                <Image src="/guests/step-check.svg" alt="" width={15.4209} height={9.82819} />
              ) : isComplete ? (
                <svg viewBox="0 0 16 12" className="h-3 w-4" fill="none" aria-hidden="true">
                  <path
                    d="M1 6.2 5.5 10.5 15 1"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              ) : (
                step
              )}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

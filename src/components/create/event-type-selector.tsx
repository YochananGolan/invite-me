'use client'

import * as SelectPrimitive from '@radix-ui/react-select'

import { EVENT_TYPES, type EventType } from '@/domain/event-types'
import { he } from '@/i18n/he'

interface EventTypeSelectorProps {
  value: EventType
  onValueChange: (value: EventType) => void
  variant?: 'creation' | 'template-filter'
}

export function EventTypeSelector({
  value,
  onValueChange,
  variant = 'creation',
}: EventTypeSelectorProps): React.JSX.Element {
  const isTemplateFilter = variant === 'template-filter'

  return (
    <div
      className={
        isTemplateFilter
          ? 'relative flex h-full min-w-0 flex-1 items-center justify-start gap-[5px] px-5 md:justify-between md:gap-3'
          : 'relative flex h-full w-full items-center justify-start gap-[5px] text-danger md:h-auto md:w-auto md:justify-end'
      }
    >
      {isTemplateFilter ? (
        <h2 className="text-[12px] font-normal text-danger md:text-base">
          {he.invitationEditor.panels.templates.title.replace('{eventType}', value)}
        </h2>
      ) : (
        <h1 className="whitespace-nowrap text-[16px] font-medium leading-6 md:text-[clamp(12px,1.55vw,22px)] md:leading-8">
          {he.templateSelection.heading}
        </h1>
      )}
      <SelectPrimitive.Root
        dir="rtl"
        value={value}
        onValueChange={(nextValue) => onValueChange(nextValue as EventType)}
      >
        {/* Expand the click area while keeping the popup anchored to the chevron button. */}
        <SelectPrimitive.Trigger
          aria-label={
            isTemplateFilter
              ? he.invitationEditor.panels.templates.categoryLabel
              : he.templateSelection.selectorAriaLabel
          }
          className={
            isTemplateFilter
              ? "group flex size-6 shrink-0 cursor-pointer items-center justify-center text-primary after:absolute after:inset-0 after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              : 'group flex cursor-pointer items-center gap-[10px] whitespace-nowrap text-[16px] font-medium leading-6 text-danger focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:text-[clamp(12px,1.55vw,22px)] md:leading-8'
          }
        >
          {!isTemplateFilter && <SelectPrimitive.Value>{`ל${value}`}</SelectPrimitive.Value>}
          <SelectPrimitive.Icon className="text-primary transition-transform group-data-[state=open]:rotate-180">
            <svg
              viewBox="0 0 12 7"
              className={
                isTemplateFilter ? 'h-[6px] w-[9.6px] md:h-[7px] md:w-[11px]' : 'h-[7px] w-[11px]'
              }
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M1 1 6 6 11 1"
                stroke="currentColor"
                strokeWidth="1.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>
        <SelectPrimitive.Portal>
          <SelectPrimitive.Content
            position="popper"
            sideOffset={6}
            align="end"
            className="z-50 max-h-[min(360px,var(--radix-select-content-available-height))] min-w-[220px] overflow-hidden rounded-md border border-neutral-300 bg-white shadow-section"
          >
            <SelectPrimitive.Viewport className="p-1">
              {EVENT_TYPES.map((eventType) => (
                <SelectPrimitive.Item
                  key={eventType}
                  value={eventType}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded px-3 py-2 text-right text-base text-black outline-none select-none data-[highlighted]:bg-neutral-200"
                >
                  <SelectPrimitive.ItemText>{eventType}</SelectPrimitive.ItemText>
                  <SelectPrimitive.ItemIndicator className="text-success">
                    <span aria-hidden="true">✓</span>
                  </SelectPrimitive.ItemIndicator>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.Viewport>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>
      {!isTemplateFilter && (
        <span
          aria-hidden="true"
          className="absolute bottom-[8px] right-0 h-px w-[30px] bg-primary md:hidden"
        />
      )}
    </div>
  )
}

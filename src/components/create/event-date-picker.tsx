'use client'

import dayjs, { type Dayjs } from 'dayjs'
import Image from 'next/image'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { he } from '@/i18n/he'

const CALENDAR_CELL_COUNT = 42

interface EventDatePickerProps {
  id: string
  label: string
  value: string
  displayValue?: string
  onValueChange: (value: string) => void
}

function getCalendarDays(month: Dayjs): Dayjs[] {
  const firstVisibleDay = month.startOf('month').subtract(month.startOf('month').day(), 'day')
  return Array.from({ length: CALENDAR_CELL_COUNT }, (_, index) =>
    firstVisibleDay.add(index, 'day'),
  )
}

export function EventDatePicker({
  id,
  label,
  value,
  displayValue,
  onValueChange,
}: EventDatePickerProps): React.JSX.Element {
  const [isOpen, setIsOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popupRef = useRef<HTMLDivElement>(null)
  const [popupPosition, setPopupPosition] = useState({ left: 0, top: 0, side: 'top' })
  const [visibleMonth, setVisibleMonth] = useState(() =>
    value ? dayjs(value).startOf('month') : dayjs().startOf('month'),
  )
  const days = useMemo(() => getCalendarDays(visibleMonth), [visibleMonth])
  const selectedDate = value ? dayjs(value) : null
  const calendar = he.eventDetails.calendar
  const today = dayjs().startOf('day')

  useLayoutEffect(() => {
    if (!isOpen) return
    const updatePosition = (): void => {
      const trigger = triggerRef.current?.getBoundingClientRect()
      const popup = popupRef.current?.getBoundingClientRect()
      if (!trigger || !popup) return
      const margin = 12
      const gap = 8
      const availableAbove = trigger.top - margin - gap
      const availableBelow = window.innerHeight - trigger.bottom - margin - gap
      const side =
        availableAbove >= popup.height || availableAbove >= availableBelow ? 'top' : 'bottom'
      const desiredTop = side === 'top' ? trigger.top - popup.height - gap : trigger.bottom + gap
      setPopupPosition({
        left: Math.max(
          margin,
          Math.min(trigger.right - popup.width, window.innerWidth - popup.width - margin),
        ),
        top: Math.max(margin, Math.min(desiredTop, window.innerHeight - popup.height - margin)),
        side,
      })
    }
    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [isOpen, visibleMonth])

  useEffect(() => {
    if (!isOpen) return
    const closeOnOutsidePointer = (event: PointerEvent): void => {
      const target = event.target as Node
      if (!triggerRef.current?.contains(target) && !popupRef.current?.contains(target)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('pointerdown', closeOnOutsidePointer)
    return () => document.removeEventListener('pointerdown', closeOnOutsidePointer)
  }, [isOpen])

  const openCalendar = (): void => {
    if (value && !dayjs(value).isBefore(today, 'day')) {
      setVisibleMonth(dayjs(value).startOf('month'))
    } else {
      setVisibleMonth(today.startOf('month'))
    }
    setIsOpen(true)
  }

  return (
    <div
      className="relative flex h-[43px] min-w-0 items-end border-b border-neutral-300 pb-2 focus-within:border-primary"
      onKeyDown={(event) => {
        if (event.key === 'Escape') setIsOpen(false)
      }}
    >
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => (isOpen ? setIsOpen(false) : openCalendar())}
        className="flex w-full cursor-pointer items-center justify-between gap-2 text-base text-neutral-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <span
          className={`whitespace-nowrap ${value ? 'text-neutral-900' : 'text-sm md:text-base'}`}
        >
          {displayValue || value || label}
        </span>
        <Image
          src="/icons/event-date.svg"
          alt=""
          width={19}
          height={16}
          className="h-4 w-[19px] shrink-0"
        />
      </button>

      {isOpen
        ? createPortal(
            <div
              ref={popupRef}
              role="dialog"
              aria-label={calendar.chooseDate}
              data-side={popupPosition.side}
              className="pointer-events-auto fixed z-[100] max-h-[calc(100dvh-24px)] w-[min(280px,calc(100vw-24px))] overflow-y-auto rounded-sm border border-neutral-300 bg-white p-3 shadow-section"
              style={{ left: popupPosition.left, top: popupPosition.top }}
            >
              <div className="mb-3 flex items-center justify-between">
                <button
                  type="button"
                  aria-label={calendar.nextMonth}
                  onClick={() => setVisibleMonth((month) => month.add(1, 'month'))}
                  className="flex size-8 cursor-pointer items-center justify-center text-xl text-primary focus-visible:outline-2 focus-visible:outline-primary"
                >
                  ‹
                </button>
                <span className="text-base text-neutral-900">
                  {calendar.months[visibleMonth.month()]} {visibleMonth.year()}
                </span>
                <button
                  type="button"
                  aria-label={calendar.previousMonth}
                  disabled={!visibleMonth.isAfter(today, 'month')}
                  onClick={() => setVisibleMonth((month) => month.subtract(1, 'month'))}
                  className="flex size-8 cursor-pointer items-center justify-center text-xl text-primary focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ›
                </button>
              </div>

              <div className="grid grid-cols-7 text-center text-sm text-neutral-600" dir="rtl">
                {calendar.weekDays.map((dayName) => (
                  <span key={dayName} className="py-1" aria-hidden="true">
                    {dayName}
                  </span>
                ))}
                {days.map((day) => {
                  const isCurrentMonth = day.month() === visibleMonth.month()
                  const isPast = day.isBefore(today, 'day')
                  const isSelected = selectedDate?.isSame(day, 'day') ?? false
                  const dayValue = day.format('YYYY-MM-DD')

                  return (
                    <button
                      key={dayValue}
                      type="button"
                      aria-label={dayValue}
                      aria-pressed={isSelected}
                      disabled={isPast}
                      onClick={() => {
                        onValueChange(dayValue)
                        setIsOpen(false)
                      }}
                      className={`flex aspect-square items-center justify-center rounded-full text-sm focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40 ${isSelected ? 'bg-primary text-white' : isCurrentMonth ? 'cursor-pointer text-neutral-900 hover:bg-neutral-200' : 'cursor-not-allowed text-neutral-300'}`}
                    >
                      {day.date()}
                    </button>
                  )
                })}
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  )
}

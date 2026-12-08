'use client'

import { createPortal } from 'react-dom'
import { useId, useState } from 'react'

interface EditorControlTooltipProps {
  label: string
  children: React.ReactNode
  className?: string
}

export function EditorControlTooltip({
  label,
  children,
  className = '',
}: EditorControlTooltipProps): React.JSX.Element {
  const id = useId()
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null)

  const show = (element: HTMLElement): void => {
    if (window.matchMedia('(max-width: 767px)').matches) {
      setPosition(null)
      return
    }
    const rect = element.getBoundingClientRect()
    const edgeInset = 88
    setPosition({
      x: Math.max(edgeInset, Math.min(rect.left + rect.width / 2, window.innerWidth - edgeInset)),
      y: Math.max(28, rect.top - 6),
    })
  }

  return (
    <span
      className={`inline-flex items-center justify-center ${className}`}
      onPointerEnter={(event) => show(event.currentTarget)}
      onPointerLeave={() => setPosition(null)}
      onFocusCapture={(event) => show(event.currentTarget)}
      onBlurCapture={() => setPosition(null)}
      aria-describedby={position ? id : undefined}
    >
      {children}
      {position
        ? createPortal(
            <span
              id={id}
              role="tooltip"
              className="pointer-events-none fixed z-[100] max-w-40 rounded bg-neutral-900 px-2 py-1 text-center text-xs text-white shadow-sm"
              style={{
                left: position.x,
                top: position.y,
                transform: 'translate(-50%, -100%)',
              }}
            >
              {label}
            </span>,
            document.body,
          )
        : null}
    </span>
  )
}

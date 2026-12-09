'use client'

import { useEffect, useRef } from 'react'
import { he } from '@/i18n/he'

export type LayerAction = 'front' | 'forward' | 'backward' | 'back'
interface EditorLayerMenuProps {
  position: { x: number; y: number }
  onAction: (action: LayerAction) => void
  onClose: () => void
}

export function EditorLayerMenu({
  position,
  onAction,
  onClose,
}: EditorLayerMenuProps): React.JSX.Element {
  const menuRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    menuRef.current?.querySelector('button')?.focus()
    const outside = (event: PointerEvent): void => {
      if (!menuRef.current?.contains(event.target as Node)) onClose()
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [onClose])
  const copy = he.invitationEditor.layers
  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label={copy.title}
      dir="rtl"
      className="fixed z-40 w-[180px] rounded border border-neutral-300 bg-white p-1 text-sm shadow-section"
      style={{
        left: Math.max(8, Math.min(position.x - 90, window.innerWidth - 188)),
        top: Math.max(8, Math.min(position.y, window.innerHeight - 180)),
      }}
      onKeyDown={(event) => {
        if (event.key === 'Tab') {
          onClose()
          return
        }
        if (event.key === 'Escape') {
          event.preventDefault()
          onClose()
          return
        }
        const keys = ['ArrowDown', 'ArrowUp', 'Home', 'End']
        if (!keys.includes(event.key)) return
        event.preventDefault()
        const buttons = Array.from(event.currentTarget.querySelectorAll('button'))
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
        const next =
          event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? buttons.length - 1
              : (index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length
        buttons[next]?.focus()
      }}
    >
      {(['front', 'forward', 'backward', 'back'] as const).map((action) => (
        <button
          key={action}
          type="button"
          role="menuitem"
          className="block w-full cursor-pointer rounded px-3 py-2 text-right text-primary hover:bg-neutral-100 focus:bg-neutral-100 focus:outline-none"
          onClick={() => onAction(action)}
        >
          {copy[action]}
        </button>
      ))}
    </div>
  )
}

'use client'

import Image from 'next/image'

import { he } from '@/i18n/he'

export const MIN_EDITOR_ZOOM = 0.5
export const MAX_EDITOR_ZOOM = 3
export const EDITOR_ZOOM_STEP = 0.1

interface EditorZoomControlsProps {
  zoom: number
  onChange: (zoom: number) => void
  disabled: boolean
}

export function EditorZoomControls({
  zoom,
  onChange,
  disabled,
}: EditorZoomControlsProps): React.JSX.Element {
  const copy = he.invitationEditor.actions
  const update = (value: number): void =>
    onChange(Math.min(MAX_EDITOR_ZOOM, Math.max(MIN_EDITOR_ZOOM, Math.round(value * 10) / 10)))

  return (
    <div className="flex items-center" dir="ltr">
      <div className="flex items-center gap-1 min-[1101px]:hidden">
        <button
          type="button"
          aria-label={copy.zoomOut}
          disabled={disabled || zoom <= MIN_EDITOR_ZOOM}
          onClick={() => update(zoom - EDITOR_ZOOM_STEP)}
          className="flex size-7 items-center justify-center rounded-full border border-primary bg-white text-primary disabled:opacity-40"
        >
          −
        </button>
        <button
          type="button"
          aria-label={copy.zoomIn}
          disabled={disabled || zoom >= MAX_EDITOR_ZOOM}
          onClick={() => update(zoom + EDITOR_ZOOM_STEP)}
          className="flex size-7 items-center justify-center rounded-full border border-primary bg-white text-primary disabled:opacity-40"
        >
          +
        </button>
      </div>
      <div className="relative hidden h-10 w-[218px] min-[1101px]:block">
        <Image
          src="/editor/zoom-control.svg"
          alt=""
          width={218}
          height={40}
          className="h-10 w-[218px]"
        />
        <button
          type="button"
          aria-label={copy.zoomOut}
          disabled={disabled || zoom <= MIN_EDITOR_ZOOM}
          onClick={() => update(zoom - EDITOR_ZOOM_STEP)}
          className="absolute inset-y-0 left-0 w-10 cursor-pointer rounded-l-full focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-default"
        />
        <div className="absolute inset-y-0 right-10 left-10 flex items-center bg-white px-[7px]">
          <input
            type="range"
            aria-label={copy.zoomPercent}
            min={50}
            max={300}
            step={10}
            value={Math.round(zoom * 100)}
            disabled={disabled}
            onChange={(event) => update(Number(event.target.value) / 100)}
            className="editor-range editor-zoom-range w-full"
          />
        </div>
        <button
          type="button"
          aria-label={copy.zoomIn}
          disabled={disabled || zoom >= MAX_EDITOR_ZOOM}
          onClick={() => update(zoom + EDITOR_ZOOM_STEP)}
          className="absolute inset-y-0 right-0 w-10 cursor-pointer rounded-r-full focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-default"
        />
      </div>
      <output className="sr-only" aria-live="polite">
        {Math.round(zoom * 100)}%
      </output>
    </div>
  )
}

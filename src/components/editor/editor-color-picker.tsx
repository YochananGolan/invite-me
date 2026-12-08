'use client'

import { useEffect, useRef, useState } from 'react'
import * as Select from '@radix-ui/react-select'

import { he } from '@/i18n/he'
import { hexToHsv, hsvToHex } from './editor-color'
import { formatEditorColor, parseEditorColor, type EditorColorFormat } from './editor-color-format'
import { EditorControlTooltip } from './editor-control-tooltip'

interface EditorColorPickerProps {
  color: string
  opacity: number
  onChange: (color: string, opacity: number) => void
  ariaLabel?: string
  paletteSize?: 'regular' | 'background'
}

interface EyeDropperWindow extends Window {
  EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> }
}

export function EditorColorPicker({
  color,
  opacity,
  onChange,
  ariaLabel,
  paletteSize = 'regular',
}: EditorColorPickerProps): React.JSX.Element {
  const copy = he.invitationEditor.panels.text
  const paletteRef = useRef<HTMLDivElement>(null)
  const [format, setFormat] = useState<EditorColorFormat>('hex')
  const [colorInput, setColorInput] = useState(color.toUpperCase())
  const [isEyeDropperAvailable, setIsEyeDropperAvailable] = useState(false)
  const [eyeDropperError, setEyeDropperError] = useState('')
  useEffect(() => setColorInput(formatEditorColor(color, format)), [color, format])
  useEffect(() => {
    setIsEyeDropperAvailable(
      Boolean((window as EyeDropperWindow).EyeDropper && window.isSecureContext),
    )
  }, [])
  const hsv = hexToHsv(color)

  const updateFromPointer = (clientX: number, clientY: number): void => {
    const rect = paletteRef.current?.getBoundingClientRect()
    if (!rect) return
    const saturation = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
    const value = 1 - Math.max(0, Math.min(1, (clientY - rect.top) / rect.height))
    onChange(hsvToHex({ hue: hsv.hue, saturation, value }), opacity)
  }

  const commitColor = (): void => {
    if (colorInput.trim() === formatEditorColor(color, format)) return
    const normalized = parseEditorColor(colorInput, format)
    if (normalized) {
      setColorInput(formatEditorColor(normalized, format))
      if (normalized !== color.toUpperCase()) onChange(normalized, opacity)
    } else setColorInput(formatEditorColor(color, format))
  }

  const pickFromScreen = async (): Promise<void> => {
    const EyeDropper = (window as EyeDropperWindow).EyeDropper
    if (!EyeDropper) return
    setEyeDropperError('')
    try {
      const result = await new EyeDropper().open()
      onChange(result.sRGBHex.toUpperCase(), opacity)
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        setEyeDropperError(copy.eyeDropperFailed)
      }
    }
  }

  return (
    <div
      data-editor-color-picker
      className="flex flex-col gap-3"
      aria-label={ariaLabel ?? copy.colorPicker}
    >
      <div
        ref={paletteRef}
        role="presentation"
        className={`relative h-[min(84vw,304px)] w-full cursor-crosshair overflow-hidden rounded-lg touch-none ${paletteSize === 'background' ? 'md:h-[264px]' : 'md:h-[190px]'}`}
        style={{ backgroundColor: `hsl(${hsv.hue} 100% 50%)` }}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId)
          updateFromPointer(event.clientX, event.clientY)
        }}
        onPointerMove={(event) => {
          if (event.buttons) updateFromPointer(event.clientX, event.clientY)
        }}
      >
        <div className="absolute inset-0 bg-gradient-to-r from-white to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-black to-transparent" />
        <span
          className="pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white shadow-[0_0_1px_#000]"
          style={{ left: `${hsv.saturation * 100}%`, top: `${(1 - hsv.value) * 100}%` }}
        />
      </div>
      <div className="flex items-center gap-3" dir="ltr">
        <EditorControlTooltip
          label={isEyeDropperAvailable ? copy.pickFromScreen : copy.eyeDropperUnavailable}
        >
          <button
            type="button"
            aria-label={copy.pickFromScreen}
            disabled={!isEyeDropperAvailable}
            onClick={() => void pickFromScreen()}
            className="flex size-7 shrink-0 cursor-pointer items-center justify-center text-neutral-700 focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40"
          >
            <img src="/editor/color-eyedropper.svg" alt="" />
          </button>
        </EditorControlTooltip>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <input
            type="range"
            aria-label={copy.hue}
            min={0}
            max={359}
            value={Math.round(hsv.hue)}
            onChange={(event) =>
              onChange(hsvToHex({ ...hsv, hue: Number(event.target.value) }), opacity)
            }
            className="editor-hue-range w-full cursor-pointer"
          />
          <div className="relative h-3 rounded-full">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full bg-white"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full bg-[url('/editor/color-checkerboard.png')] bg-[length:11.587px_11.587px] opacity-10"
            />
            <input
              type="range"
              aria-label={copy.opacity}
              min={0}
              max={100}
              value={Math.round(opacity * 100)}
              onChange={(event) => onChange(color, Number(event.target.value) / 100)}
              className="editor-opacity-range relative block w-full cursor-pointer"
              style={{
                backgroundColor: 'transparent',
                backgroundImage: `linear-gradient(to right, transparent, ${color})`,
              }}
            />
          </div>
        </div>
      </div>
      {eyeDropperError ? (
        <p role="status" className="text-xs text-danger">
          {eyeDropperError}
        </p>
      ) : null}
      <div className="flex gap-1" dir="ltr">
        <input
          type="text"
          aria-label={
            format === 'hex' ? copy.hexColor : format === 'rgb' ? copy.rgbColor : copy.hslColor
          }
          value={colorInput}
          maxLength={format === 'hex' ? 7 : 40}
          onChange={(event) => setColorInput(event.target.value)}
          onBlur={commitColor}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              commitColor()
            }
          }}
          className="h-[40.47px] min-w-0 flex-1 rounded bg-neutral-200 px-2 text-center text-sm text-neutral-900"
        />
        <Select.Root value={format} onValueChange={(next) => setFormat(next as EditorColorFormat)}>
          <Select.Trigger
            aria-label={copy.colorFormat}
            className="flex h-[40.47px] w-[76.68px] shrink-0 cursor-pointer items-center gap-[4.26px] rounded-[8.52px] border-[1.065px] border-[#b1b6bf] bg-white p-[8.52px] font-[Inter] text-[14.91px] text-[#010814] shadow-[0_1.065px_2.13px_rgba(5,32,81,0.05)] focus-visible:outline-2 focus-visible:outline-primary"
          >
            <Select.Value />
            <Select.Icon>
              <img src="/editor/color-format-chevron.svg" alt="" />
            </Select.Icon>
          </Select.Trigger>
          <Select.Portal>
            <Select.Content
              data-editor-color-picker
              position="popper"
              sideOffset={4}
              className="z-50 min-w-[76.68px] overflow-hidden rounded-md border border-neutral-300 bg-white p-1 text-sm text-neutral-900 shadow-sm"
              dir="ltr"
            >
              <Select.Viewport>
                {(['hex', 'rgb', 'hsl'] as const).map((value) => (
                  <Select.Item
                    key={value}
                    value={value}
                    className="cursor-pointer rounded px-2 py-1 outline-none data-[highlighted]:bg-neutral-100"
                  >
                    <Select.ItemText>{copy.colorFormats[value]}</Select.ItemText>
                  </Select.Item>
                ))}
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>
      </div>
    </div>
  )
}

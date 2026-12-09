'use client'

import { EditorColorPicker } from './editor-color-picker'
import { he } from '@/i18n/he'

export interface BackgroundTint {
  color: string
  opacity: number
}

interface EditorBackgroundPanelProps {
  tint: BackgroundTint
  onChange: (tint: BackgroundTint) => void
}

export function EditorBackgroundPanel({
  tint,
  onChange,
}: EditorBackgroundPanelProps): React.JSX.Element {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
      <EditorColorPicker
        color={tint.color}
        opacity={tint.opacity}
        ariaLabel={he.invitationEditor.panels.background.colorPicker}
        paletteSize="background"
        onChange={(color, opacity) =>
          onChange({ color, opacity: color !== tint.color && tint.opacity === 0 ? 0.35 : opacity })
        }
      />
    </div>
  )
}

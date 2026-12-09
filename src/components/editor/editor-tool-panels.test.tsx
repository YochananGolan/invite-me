import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { EditorToolPanel } from './editor-tool-panels'
import type { TextSelection } from './invitation-canvas'
import { he } from '@/i18n/he'

describe('editor number controls', () => {
  beforeEach(() =>
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: false })),
    ),
  )
  afterEach(() => vi.unstubAllGlobals())
  it('shows a compact font size without modifying the canvas until a button is used', async () => {
    const update = vi.fn()
    const selection: TextSelection = {
      id: 'test',
      text: 'Test',
      fontSize: 72.55323028564453,
      fontFamily: 'Heebo',
      isBold: false,
      isItalic: false,
      fill: '#000000',
      fillOpacity: 1,
      textAlign: 'center',
      lineSpacing: 0,
      charSpacing: 0,
      curve: 50,
      stroke: '#000000',
      strokeWidth: 0,
      shadowBlur: 0,
      shadowOffsetX: 0,
      shadowOffsetY: 0,
    }
    render(
      <EditorToolPanel
        templateCategory="חתונה"
        onTemplateCategoryChange={vi.fn()}
        selectedTool="text"
        selectedTemplateId="template-1"
        selection={selection}
        onUpdateText={update}
        onClose={vi.fn()}
        onTemplateSelect={vi.fn()}
        onAddText={vi.fn()}
        onAddSticker={vi.fn()}
        onAddImage={vi.fn()}
        onRemoveImage={vi.fn()}
        onImageBusyChange={vi.fn()}
        isAddingSticker={false}
        backgroundTint={{ color: '#FFFFFF', opacity: 0 }}
        onBackgroundTintChange={vi.fn()}
      />,
    )
    expect(screen.getByText('73', { selector: 'output' })).toBeInTheDocument()
    expect(screen.queryByText('72.55323028564453')).not.toBeInTheDocument()
    expect(update).not.toHaveBeenCalled()
    await userEvent.click(
      screen.getByRole('button', {
        name: `${he.invitationEditor.panels.text.increase} ${he.invitationEditor.panels.text.fontSize}`,
      }),
    )
    expect(update).toHaveBeenCalledWith({ fontSize: 74 })
  })
})

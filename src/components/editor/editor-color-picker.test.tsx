import { useState } from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { EditorColorPicker } from './editor-color-picker'
import { he } from '@/i18n/he'

const copy = he.invitationEditor.panels.text
beforeEach(() =>
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: false })),
  ),
)
afterEach(() => vi.unstubAllGlobals())

function Host() {
  const [color, setColor] = useState('#FF0000')
  const [opacity, setOpacity] = useState(0.5)
  return (
    <EditorColorPicker
      color={color}
      opacity={opacity}
      onChange={(next, alpha) => {
        setColor(next)
        setOpacity(alpha)
      }}
    />
  )
}

describe('EditorColorPicker', () => {
  it('updates color and its alpha gradient when a HEX color is entered', async () => {
    const user = userEvent.setup()
    render(<Host />)
    const field = screen.getByRole('textbox', { name: copy.hexColor })
    await user.clear(field)
    await user.type(field, '#00FF00{Enter}')
    expect(screen.getByRole('slider', { name: copy.opacity })).toHaveStyle({
      backgroundImage: 'linear-gradient(to right, transparent, #00FF00)',
    })
    expect(screen.getByRole('slider', { name: copy.opacity })).toHaveValue('50')
  })

  it('restores the current color after invalid input', async () => {
    const user = userEvent.setup()
    render(<Host />)
    const field = screen.getByRole('textbox', { name: copy.hexColor })
    await user.clear(field)
    await user.type(field, '#GG0000{Enter}')
    expect(field).toHaveValue('#FF0000')
    expect(screen.getByRole('slider', { name: copy.opacity })).toHaveValue('50')
  })

  it('applies a sampled screen color while retaining opacity', async () => {
    const onChange = vi.fn()
    vi.stubGlobal('isSecureContext', true)
    vi.stubGlobal(
      'EyeDropper',
      class {
        async open() {
          return { sRGBHex: '#336699' }
        }
      },
    )
    render(<EditorColorPicker color="#FF0000" opacity={0.5} onChange={onChange} />)
    await userEvent.click(screen.getByRole('button', { name: copy.pickFromScreen }))
    await waitFor(() => expect(onChange).toHaveBeenCalledWith('#336699', 0.5))
  })
})

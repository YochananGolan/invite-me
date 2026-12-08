import * as React from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import { describe, expect, it } from 'vitest'

import { OtpInput } from './otp-input'
import { OTP_LENGTH } from './auth-flow'
import { he } from '@/i18n/he'

/**
 * OtpInput behavior (jsdom): auto-advance, backspace stepping, paste fill.
 * The component is controlled, so the test wraps it in a tiny stateful host.
 */
function Host({ initial = '' }: { initial?: string }): React.JSX.Element {
  const [value, setValue] = React.useState(initial)
  return <OtpInput value={value} onValueChange={setValue} />
}

// 1-based box lookup; getByLabelText always resolves to a concrete element.
function box(oneBased: number): HTMLInputElement {
  return screen.getByLabelText(`${he.auth.screens.otp.boxLabel} ${oneBased}`) as HTMLInputElement
}

function boxes(): HTMLInputElement[] {
  return Array.from({ length: OTP_LENGTH }, (_, i) => box(i + 1))
}

describe('OtpInput', () => {
  it('renders exactly OTP_LENGTH labelled boxes inside a labelled group', () => {
    render(<Host />)
    expect(screen.getByRole('group', { name: he.auth.screens.otp.inputGroupLabel })).toBeInTheDocument()
    expect(boxes()).toHaveLength(OTP_LENGTH)
  })

  it('auto-advances focus to the next box as digits are typed', async () => {
    const user = userEvent.setup()
    render(<Host />)

    await user.click(box(1))
    await user.keyboard('12')

    expect(box(1)).toHaveValue('1')
    expect(box(2)).toHaveValue('2')
    expect(box(3)).toHaveFocus()
  })

  it('ignores non-digit characters', async () => {
    const user = userEvent.setup()
    render(<Host />)
    await user.click(box(1))
    await user.keyboard('a')
    expect(box(1)).toHaveValue('')
  })

  it('backspace on an empty box clears the previous digit and steps back', async () => {
    const user = userEvent.setup()
    render(<Host initial="12" />)
    // Focus the 3rd (empty) box and press Backspace.
    await user.click(box(3))
    await user.keyboard('{Backspace}')

    expect(box(2)).toHaveValue('')
    expect(box(2)).toHaveFocus()
  })

  it('fills every box when a 6-digit string is pasted', async () => {
    const user = userEvent.setup()
    render(<Host />)
    await user.click(box(1))
    await user.paste('123456')

    expect(boxes().map((b) => b.value).join('')).toBe('123456')
  })

  it('has no axe violations', async () => {
    const { container } = render(<Host initial="123" />)
    expect(await axe(container)).toHaveNoViolations()
  })
})

import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import { describe, expect, it, vi } from 'vitest'

import { TextField } from './text-field'

describe('TextField', () => {
  it('associates the label with the input via htmlFor/id', () => {
    render(<TextField label="שם מלא" />)

    // getByLabelText only resolves if label htmlFor matches the input id.
    const input = screen.getByLabelText('שם מלא')
    expect(input).toHaveAccessibleName('שם מלא')
  })

  it('wires the error message to the input via aria-describedby and sets aria-invalid', () => {
    render(<TextField label="אימייל" hasError message="כתובת לא תקינה" />)

    const input = screen.getByRole('textbox')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription('כתובת לא תקינה')
    expect(input).toHaveAccessibleName('אימייל')
    const error = screen.getByText('כתובת לא תקינה')
    expect(error.tagName).toBe('LABEL')
    expect(error.compareDocumentPosition(input) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('does not set aria-invalid or aria-describedby when there is no error', () => {
    render(<TextField label="טלפון" message="לדוגמה 050-0000000" />)

    const input = screen.getByRole('textbox')
    expect(input).not.toHaveAttribute('aria-invalid')
    expect(input).not.toHaveAttribute('aria-describedby')
  })

  it('calls onValueChange for each typed character (controlled contract)', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()

    // Controlled with a fixed empty value: the input always echoes `value`, so
    // we assert the handler calls, not accumulated DOM value.
    render(<TextField label="הערות" value="" onValueChange={onValueChange} />)

    await user.type(screen.getByRole('textbox'), 'abc')

    expect(onValueChange).toHaveBeenCalledTimes(3)
    expect(onValueChange).toHaveBeenNthCalledWith(1, 'a')
    expect(onValueChange).toHaveBeenNthCalledWith(2, 'b')
    expect(onValueChange).toHaveBeenNthCalledWith(3, 'c')
  })

  it('renders the leading icon when provided', () => {
    render(<TextField label="חיפוש" icon={<span data-testid="lead-icon">i</span>} />)

    expect(screen.getByTestId('lead-icon')).toBeInTheDocument()
  })

  it('disables the input when isDisabled is set', () => {
    render(<TextField label="נעול" isDisabled />)

    expect(screen.getByRole('textbox')).toBeDisabled()
  })

  it('has no axe violations in a representative state', async () => {
    const { container } = render(
      <TextField
        label="אימייל"
        hasError
        message="כתובת לא תקינה"
        value=""
        onValueChange={() => {}}
      />,
    )

    expect(await axe(container)).toHaveNoViolations()
  })
})

import * as React from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { FullNameStep } from './full-name-step'
import { he } from '@/i18n/he'

/**
 * FullNameStep: the name field is labelled, and `אישור` raises onConfirm so the
 * parent can run the name-required validation. (Validation itself lives in the
 * modal; this asserts the wiring + a11y.)
 */
describe('FullNameStep', () => {
  it('renders a labelled name field and the confirm button', () => {
    render(<FullNameStep fullName="" onFullNameChange={() => {}} onConfirm={() => {}} />)
    expect(screen.getByLabelText(he.auth.fullNameLabel)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: he.auth.screens.actions.confirm })).toBeInTheDocument()
  })

  it('raises onFullNameChange as the user types', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<FullNameStep fullName="" onFullNameChange={onChange} onConfirm={() => {}} />)
    await user.type(screen.getByLabelText(he.auth.fullNameLabel), 'ד')
    expect(onChange).toHaveBeenCalledWith('ד')
  })

  it('raises onConfirm when אישור is pressed', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()
    render(<FullNameStep fullName="דנה" onFullNameChange={() => {}} onConfirm={onConfirm} />)
    await user.click(screen.getByRole('button', { name: he.auth.screens.actions.confirm }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('shows the error message on the field when provided', () => {
    render(
      <FullNameStep
        fullName=""
        onFullNameChange={() => {}}
        onConfirm={() => {}}
        error={he.auth.screens.validation.nameRequired}
      />,
    )
    expect(screen.getByText(he.auth.screens.validation.nameRequired)).toBeInTheDocument()
  })
})

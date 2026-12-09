import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { PackageSelectionContent } from './package-selection-content'
import { INVITATION_PLANS } from '@/services/payment/plans'
import { he } from '@/i18n/he'

describe('PackageSelectionContent', () => {
  it('shows all five canonical packages and twelve included features', () => {
    render(<PackageSelectionContent />)
    const table = screen.getByRole('table')
    expect(within(table).getAllByRole('row')).toHaveLength(5)
    expect(
      within(table).getAllByRole('button', { name: he.invitationSending.choose }),
    ).toHaveLength(5)
    for (const plan of INVITATION_PLANS) {
      expect(within(table).getByText(`${plan.price} ₪`)).toBeInTheDocument()
    }
    expect(screen.getByText('100 הודעות נוספות')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(12)
  })

  it('passes the selected canonical plan to the existing checkout callback', async () => {
    const onChoose = vi.fn()
    const user = userEvent.setup()
    render(<PackageSelectionContent onChoose={onChoose} />)
    const row = screen.getByText('200 הודעות').closest('tr')
    if (!row) throw new Error('Missing package row')
    await user.click(within(row).getByRole('button', { name: he.invitationSending.choose }))
    expect(onChoose).toHaveBeenCalledExactlyOnceWith(INVITATION_PLANS[1], 'tranzila')
  })

  it('disables insufficient packages while leaving sufficient ones selectable', () => {
    render(<PackageSelectionContent onChoose={vi.fn()} guestCount={201} />)
    const buttons = screen.getAllByRole('button', { name: he.invitationSending.choose })
    expect(buttons[0]).toBeDisabled()
    expect(buttons[1]).toBeDisabled()
    expect(buttons[2]).toBeEnabled()
    expect(buttons[3]).toBeEnabled()
    expect(buttons[4]).toBeDisabled()
  })

  it.each([{ isStarting: true }, { isDisabled: true }])('blocks all choices when %j', (state) => {
    render(<PackageSelectionContent onChoose={vi.fn()} {...state} />)
    for (const button of screen.getAllByRole('button', { name: he.invitationSending.choose })) {
      expect(button).toBeDisabled()
    }
  })
})

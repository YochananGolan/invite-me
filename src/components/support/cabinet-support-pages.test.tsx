import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CabinetGuidesPage, CabinetHelpPage } from './cabinet-support-pages'
import { he } from '@/i18n/he'

vi.mock('@/services/auth/use-auth', () => ({
  useAuth: () => ({ status: 'signed-out', user: null }),
}))
describe('cabinet support pages', () => {
  it('reuses tutorial cards without public navigation or footer', () => {
    const { container } = render(<CabinetGuidesPage />)
    expect(screen.getAllByRole('button', { name: new RegExp(he.guides.videoAlt) })).toHaveLength(4)
    expect(container.querySelector('footer')).toBeNull()
    expect(container.querySelector('.cabinet-tutorial-gradient')).toBeInTheDocument()
  })
  it('reuses the contact form with the help confirmation label', () => {
    render(<CabinetHelpPage />)
    expect(screen.getByRole('form', { name: he.pages.help })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: he.contactPage.confirm })).toHaveAttribute(
      'type',
      'submit',
    )
    expect(screen.getByLabelText(he.contactPage.email)).toHaveAttribute('required')
  })
})

import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { AuthenticatedCreationShell } from './authenticated-creation-shell'
import { StepFourShell } from './step-four-shell'
import { he } from '@/i18n/he'

vi.mock('next/navigation', () => ({
  usePathname: () => '/create/guests',
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
}))
vi.mock('@/services/auth/use-auth', () => ({
  useAuth: () => ({ signOut: vi.fn().mockResolvedValue({ ok: true }) }),
}))

describe('Authenticated creation chrome', () => {
  it('removes the progress row and duplicate heading after completion', () => {
    render(
      <AuthenticatedCreationShell title={he.invitationSending.success} currentStep={4} isComplete>
        <p>Success content</p>
      </AuthenticatedCreationShell>,
    )
    expect(
      screen.queryByRole('list', { name: he.templateSelection.progressAriaLabel }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: he.invitationSending.success }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('navigation', { name: he.appShell.sidebarNavAriaLabel }),
    ).not.toBeInTheDocument()
  })
  it.each([3, 4] as const)('hides cabinet navigation and preserves step %s', (currentStep) => {
    render(
      <AuthenticatedCreationShell title={he.guestCreation.title} currentStep={currentStep}>
        <p>Test content</p>
      </AuthenticatedCreationShell>,
    )

    expect(screen.getByRole('main')).toContainElement(screen.getByText('Test content'))
    expect(
      screen.queryByRole('navigation', { name: he.appShell.sidebarNavAriaLabel }),
    ).not.toBeInTheDocument()
    const mobileNavigation = screen.queryByRole('navigation', {
      name: he.header.mobileNavAriaLabel,
    })
    if (currentStep === 3) expect(mobileNavigation).toBeInTheDocument()
    else expect(mobileNavigation).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: he.header.login })).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: he.header.mobile.loginAriaLabel }),
    ).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: he.appShell.logout })).toHaveLength(2)
    const steps = screen.getByRole('list', { name: he.templateSelection.progressAriaLabel })
    const items = within(steps).getAllByRole('listitem')
    expect(items).toHaveLength(4)
    expect(items[currentStep - 1]).toHaveAttribute('aria-current', 'step')
  })

  it('uses the same authenticated chrome for packages, sending and completion', () => {
    render(
      <StepFourShell title={he.invitationSending.packagesTitle}>
        <p>Packages content</p>
      </StepFourShell>,
    )
    expect(screen.getByRole('main')).toContainElement(screen.getByText('Packages content'))
    expect(
      screen.queryByRole('navigation', { name: he.appShell.sidebarNavAriaLabel }),
    ).not.toBeInTheDocument()
    const steps = screen.getByRole('list', { name: he.templateSelection.progressAriaLabel })
    expect(within(steps).getAllByRole('listitem')[3]).toHaveAttribute('aria-current', 'step')
  })
})

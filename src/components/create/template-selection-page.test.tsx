import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { he } from '@/i18n/he'
import { TemplateSelectionPage } from './template-selection-page'
import { createEventDraft } from '@/domain/event-draft'
import { readEventDraft, saveEventDraft } from '@/services/event-draft/event-draft-session'

const push = vi.fn()
const replace = vi.fn()
vi.mock('@/components/shell/public-nav', () => ({ PublicNav: () => null }))
vi.mock('@/components/shell/mobile-tab-bar', () => ({ MobileBottomNav: () => null }))
vi.mock('@/components/landing/landing-footer', () => ({ LandingFooter: () => null }))
const custom = vi.hoisted(() => ({
  upload: vi.fn(),
  prepare: vi.fn(),
  status: 'signedOut',
  user: null as { id: string } | null,
}))
vi.mock('@/services/invitation-document/custom-invitation-service', () => ({
  prepareCustomInvitation: custom.prepare,
}))
vi.mock('@/services/invitation-document/invitation-media-service', () => ({
  clearMediaLibrary: vi.fn(),
  importInvitationImage: custom.upload,
}))
vi.mock('@/services/auth/use-auth', () => ({
  useAuth: () => ({ status: custom.status, user: custom.user }),
}))
vi.mock('@/components/auth/auth-modal', () => ({
  AuthModal: ({ open, redirectTo }: { open: boolean; redirectTo: string }) =>
    open ? <div role="dialog" aria-label="Test auth" data-next={redirectTo} /> : null,
}))

vi.mock('next/navigation', () => ({
  usePathname: () => '/create',
  useRouter: () => ({ push, replace }),
}))

describe('TemplateSelectionPage', () => {
  it('discards previous flow checkpoints when selection is opened', () => {
    saveEventDraft(createEventDraft('חתונה', 'template-1'))
    sessionStorage.setItem('meet-m:invitation-document', '{"saved":true}')
    sessionStorage.setItem('meet-m:created-event-id', 'previous-event')
    render(<TemplateSelectionPage initialEventType="חתונה" />)
    expect(readEventDraft()).toBeNull()
    expect(sessionStorage.getItem('meet-m:invitation-document')).toBeNull()
    expect(sessionStorage.getItem('meet-m:created-event-id')).toBeNull()
  })
  beforeEach(() => {
    push.mockReset()
    replace.mockReset()
    sessionStorage.clear()
    custom.status = 'signedOut'
    custom.user = null
    custom.upload.mockReset().mockResolvedValue({ id: '00000000-0000-4000-8000-000000000001' })
    custom.prepare.mockReset().mockResolvedValue(undefined)
  })

  async function submitCustom(): Promise<void> {
    await act(async () => {
      fireEvent.change(
        screen.getByLabelText(he.templateSelection.uploadTemplate, { selector: 'input' }),
        { target: { files: [new File(['pixels'], 'custom.png', { type: 'image/png' })] } },
      )
    })
    await screen.findByRole('textbox', { name: 'שם הכלה' })
    fireEvent.change(screen.getByRole('textbox', { name: 'שם הכלה' }), {
      target: { value: 'Test Bride' },
    })
    fireEvent.change(screen.getByRole('textbox', { name: 'שם החתן' }), {
      target: { value: 'Test Groom' },
    })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: he.eventDetails.submit }))
    })
  }

  it('prepares a custom invitation and asks anonymous users to sign in directly for guests', async () => {
    render(<TemplateSelectionPage initialEventType="חתונה" />)
    await submitCustom()
    const auth = await screen.findByRole('dialog', { name: 'Test auth' })
    expect(auth).toHaveAttribute('data-next', '/create/guests')
    expect(readEventDraft()?.templateId).toMatch(/^custom:/)
    expect(custom.prepare).toHaveBeenCalledOnce()
    expect(push).not.toHaveBeenCalled()
  })

  it('skips the editor for an authenticated custom invitation', async () => {
    custom.status = 'signedIn'
    custom.user = { id: 'test-owner' }
    render(<TemplateSelectionPage initialEventType="חתונה" />)
    await submitCustom()
    await waitFor(() => expect(push).toHaveBeenCalledWith('/create/guests'))
    expect(push).not.toHaveBeenCalledWith('/invitation-design')
  })

  it('keeps details open for retry when custom preparation fails', async () => {
    custom.prepare.mockRejectedValue(new Error('storage unavailable'))
    render(<TemplateSelectionPage initialEventType="חתונה" />)
    await submitCustom()
    await waitFor(() => expect(screen.getAllByRole('alert').length).toBeGreaterThan(0))
    expect(screen.getByRole('textbox', { name: 'שם הכלה' })).toHaveValue('Test Bride')
    expect(push).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog', { name: 'Test auth' })).not.toBeInTheDocument()
  })

  it('navigates to the invitation editor after submitting event details', () => {
    render(<TemplateSelectionPage initialEventType="חתונה" />)

    fireEvent.click(
      screen.getByRole('button', { name: `${he.templateSelection.chooseTemplateAriaLabel} 1` }),
    )
    fireEvent.change(screen.getByRole('textbox', { name: 'שם הכלה' }), {
      target: { value: 'Test Bride' },
    })
    fireEvent.change(screen.getByRole('textbox', { name: 'שם החתן' }), {
      target: { value: 'Test Groom' },
    })
    fireEvent.click(screen.getByRole('button', { name: he.eventDetails.submit }))

    expect(push).toHaveBeenCalledWith('/invitation-design')
  })
})

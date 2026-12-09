import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { createEventDraft } from '@/domain/event-draft'
import { he } from '@/i18n/he'
import { readEventDraft, saveEventDraft } from '@/services/event-draft/event-draft-session'
import { InvitationEditorPage } from './invitation-editor-page'

const push = vi.fn()
const savedFlow = vi.hoisted(() => ({ isSignedIn: false, save: vi.fn(), create: vi.fn() }))
vi.mock('@/services/auth/use-auth', () => ({
  useAuth: () => ({
    status: savedFlow.isSignedIn ? 'signedIn' : 'signedOut',
    user: savedFlow.isSignedIn ? { id: 'test-owner' } : null,
  }),
}))
vi.mock('@/services/invitation-document/saved-invitation-service', () => ({
  saveExistingInvitation: savedFlow.save,
}))
vi.mock('@/services/events/event-save-service', async (original) => ({
  ...(await original<typeof import('@/services/events/event-save-service')>()),
  saveCurrentEvent: savedFlow.create,
}))
const canvasActions = vi.hoisted(() => ({
  addText: vi.fn(),
  updateText: vi.fn(),
  undo: vi.fn(),
  redo: vi.fn(),
  save: vi.fn(() => true),
}))

vi.mock('./invitation-canvas', async () => {
  const React = await import('react')
  return {
    InvitationCanvas: React.forwardRef(function MockCanvas(
      { onReady, onObjectSelected }: { onReady: () => void; onObjectSelected?: () => void },
      ref: React.ForwardedRef<typeof canvasActions>,
    ) {
      React.useImperativeHandle(ref, () => canvasActions)
      React.useEffect(onReady, [onReady])
      return (
        <div
          role="img"
          aria-label={he.invitationEditor.actions.canvas}
          onClick={onObjectSelected}
        />
      )
    }),
  }
})

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
}))

vi.mock('next/dynamic', async () => {
  const { InvitationCanvas } = await import('./invitation-canvas')
  return { default: () => InvitationCanvas }
})

describe('InvitationEditorPage', () => {
  it('saves an existing invitation and returns to its preview without creating an event', async () => {
    savedFlow.isSignedIn = true
    savedFlow.save.mockResolvedValue({ ok: true, data: { id: 'saved-event' } })
    render(<InvitationEditorPage savedEventId="saved-event" />)
    await userEvent.click(screen.getByRole('button', { name: he.invitationEditor.actions.save }))
    expect(savedFlow.save).toHaveBeenCalledWith('test-owner', 'saved-event')
    expect(savedFlow.create).not.toHaveBeenCalled()
    expect(push).toHaveBeenCalledWith('/invitation?eventId=saved-event')
  })
  it('adds a placeholder only on the first Text tab entry with no canvas selection', async () => {
    const user = userEvent.setup()
    render(<InvitationEditorPage />)
    await user.click(screen.getByRole('button', { name: he.invitationEditor.tools.text }))
    expect(canvasActions.addText).toHaveBeenCalledExactlyOnceWith(
      he.invitationEditor.panels.text.placeholder,
    )
    await user.click(screen.getByRole('button', { name: he.invitationEditor.tools.template }))
    await user.click(screen.getByRole('button', { name: he.invitationEditor.tools.text }))
    expect(canvasActions.addText).toHaveBeenCalledTimes(1)
  })
  it('does not add a placeholder if an object was already selected on canvas', async () => {
    const user = userEvent.setup()
    render(<InvitationEditorPage />)
    await user.click(screen.getByRole('img', { name: he.invitationEditor.actions.canvas }))
    await user.click(screen.getByRole('button', { name: he.invitationEditor.tools.text }))
    expect(canvasActions.addText).not.toHaveBeenCalled()
  })
  it('opens the existing exit dialog for browser Back and preserves the draft on cancel', async () => {
    saveEventDraft(createEventDraft('יום הולדת', 'template-1'))
    const user = userEvent.setup()
    render(<InvitationEditorPage />)
    act(() => window.dispatchEvent(new PopStateEvent('popstate', { state: {} })))
    expect(
      screen.getByRole('dialog', { name: he.invitationEditor.exitDialog.title }),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: he.invitationEditor.exitDialog.cancel }))
    expect(readEventDraft()?.eventType).toBe('יום הולדת')
    expect(push).not.toHaveBeenCalled()
    act(() => window.dispatchEvent(new PopStateEvent('popstate', { state: {} })))
    expect(
      screen.getByRole('dialog', { name: he.invitationEditor.exitDialog.title }),
    ).toBeInTheDocument()
  })
  it('allows auth navigation after explicit Save without the unload warning', async () => {
    const user = userEvent.setup()
    render(<InvitationEditorPage />)
    await user.click(screen.getByRole('button', { name: he.invitationEditor.actions.save }))
    expect(canvasActions.save).toHaveBeenCalled()
    const event = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(false)
  })
  it('warns before refresh without deleting the checkpoint and removes the warning on unmount', () => {
    saveEventDraft(createEventDraft('יום הולדת', 'template-1'))
    const { unmount } = render(<InvitationEditorPage />)
    const event = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    expect(readEventDraft()).not.toBeNull()
    unmount()
    const afterUnmount = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(afterUnmount)
    expect(afterUnmount.defaultPrevented).toBe(false)
  })
  beforeEach(() => {
    savedFlow.isSignedIn = false
    vi.clearAllMocks()
    push.mockReset()
    sessionStorage.clear()
  })

  it('opens with no editor tool selected', async () => {
    render(<InvitationEditorPage />)

    const tools = screen.getAllByRole('button', { pressed: false })
    expect(tools).toHaveLength(5)
    expect(screen.getByRole('button', { name: he.invitationEditor.tools.sticker })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    expect(
      await screen.findByRole('img', { name: he.invitationEditor.actions.canvas }),
    ).toBeInTheDocument()
  })

  it('opens and closes the template picker with the saved event type', async () => {
    saveEventDraft(createEventDraft('יום הולדת', 'template-1'))
    const user = userEvent.setup()
    render(<InvitationEditorPage />)

    await user.click(screen.getByRole('button', { name: he.invitationEditor.tools.template }))

    expect(screen.getByRole('heading', { name: 'תבניות עבור יום הולדת' })).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: he.invitationEditor.tools.template }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(
      screen.getAllByRole('button', {
        name: new RegExp(`^${he.invitationEditor.panels.templates.option} \\d+$`),
      }),
    ).toHaveLength(1)

    await user.click(screen.getByRole('button', { name: he.invitationEditor.panels.close }))

    expect(screen.queryByRole('heading', { name: 'תבניות עבור יום הולדת' })).not.toBeInTheDocument()
  })

  it('switches from templates to the text settings', async () => {
    const user = userEvent.setup()
    render(<InvitationEditorPage />)

    await user.click(screen.getByRole('button', { name: he.invitationEditor.tools.template }))
    await user.click(screen.getByRole('button', { name: he.invitationEditor.tools.text }))

    expect(
      screen.getByRole('heading', { name: he.invitationEditor.panels.text.title }),
    ).toBeInTheDocument()
    expect(screen.queryByText('תבניות עבור חתונה')).not.toBeInTheDocument()

    expect(
      screen.getByRole('button', { name: he.invitationEditor.panels.text.add }),
    ).toBeInTheDocument()
  })

  it('keeps the event when exit is cancelled and clears both checkpoints when confirmed', async () => {
    saveEventDraft(createEventDraft('יום הולדת', 'template-1'))
    sessionStorage.setItem('meet-m:invitation-document', '{"saved":true}')
    const user = userEvent.setup()
    render(<InvitationEditorPage />)

    await user.click(screen.getByRole('button', { name: he.invitationEditor.actions.back }))
    expect(
      screen.getByRole('dialog', { name: he.invitationEditor.exitDialog.title }),
    ).toBeInTheDocument()
    expect(push).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: he.invitationEditor.exitDialog.cancel }))
    expect(readEventDraft()?.eventType).toBe('יום הולדת')
    expect(sessionStorage.getItem('meet-m:invitation-document')).not.toBeNull()

    await user.click(screen.getByRole('button', { name: he.invitationEditor.actions.back }))
    await user.click(screen.getByRole('button', { name: he.invitationEditor.exitDialog.confirm }))

    expect(readEventDraft()).toBeNull()
    expect(sessionStorage.getItem('meet-m:invitation-document')).toBeNull()
    expect(push).toHaveBeenCalledWith(`/create?type=${encodeURIComponent('יום הולדת')}`)
  })

  it.each(['חתונה', 'חינה', 'בת מצווה'] as const)(
    'returns to template selection for %s after confirming exit',
    async (eventType) => {
      saveEventDraft(createEventDraft(eventType, 'template-1'))
      const user = userEvent.setup()
      render(<InvitationEditorPage />)

      await user.click(screen.getByRole('button', { name: he.invitationEditor.actions.back }))
      await user.click(screen.getByRole('button', { name: he.invitationEditor.exitDialog.confirm }))

      expect(push).toHaveBeenCalledWith(`/create?type=${encodeURIComponent(eventType)}`)
      expect(readEventDraft()).toBeNull()
    },
  )
})

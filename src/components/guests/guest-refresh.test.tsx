import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useGuestAddition } from './use-guest-addition'
const mocks = vi.hoisted(() => ({ list: vi.fn() }))
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }))
vi.mock('@/services/guests/guest-creation-service', async (original) => ({
  ...(await original<typeof import('@/services/guests/guest-creation-service')>()),
  listEventGuests: mocks.list,
}))
describe('guest reload after WhatsApp import', () => {
  it('does not replace a new event list with an earlier event response', async () => {
    let finish: (value: unknown) => void = () => {}
    mocks.list.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve
      }),
    )
    const onReload = vi.fn(),
      { result, rerender } = renderHook(
        ({ eventId }) => useGuestAddition(eventId, vi.fn(), undefined, onReload),
        { initialProps: { eventId: 'event-a' } },
      )
    let pending: Promise<boolean> | undefined
    act(() => {
      pending = result.current.reloadGuests()
    })
    rerender({ eventId: 'event-b' })
    await act(async () => {
      finish({ ok: true, data: [] })
      await pending
    })
    expect(onReload).not.toHaveBeenCalled()
  })
})

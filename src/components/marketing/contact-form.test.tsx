import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ContactForm } from './contact-form'
import { he } from '@/i18n/he'

const mocks = vi.hoisted(() => ({ send: vi.fn(), success: vi.fn(), error: vi.fn() }))
vi.mock('@/services/contact/contact-service', () => ({ sendContactMessage: mocks.send }))
vi.mock('@/hooks/use-toast', () => ({
  useToast: () => ({ success: mocks.success, error: mocks.error }),
}))
beforeEach(() => vi.resetAllMocks())
afterEach(() => vi.useRealTimers())
function fill(): void {
  fireEvent.change(screen.getByLabelText(he.contactPage.fullName), {
    target: { value: ' Test User ' },
  })
  fireEvent.change(screen.getByLabelText(he.contactPage.email), {
    target: { value: 'test@example.test' },
  })
  fireEvent.change(screen.getByLabelText(he.contactPage.message), {
    target: { value: ' Test message ' },
  })
}
describe('shared contact form', () => {
  it.each(['public', 'cabinet'] as const)(
    'keeps labels above entered values in the %s form',
    (variant) => {
      const { container } = render(<ContactForm variant={variant} />)
      fill()
      for (const caption of [he.contactPage.fullName, he.contactPage.email]) {
        const input = screen.getByRole('textbox', { name: caption })
        fireEvent.blur(input)
        const label = Array.from(container.querySelectorAll('label')).find(
          (element) => element.htmlFor === input.id,
        )
        expect(label).toBeVisible()
        expect(label).toHaveTextContent(caption)
      }
      fireEvent.change(screen.getByLabelText(he.contactPage.fullName), { target: { value: '' } })
      expect(screen.getByPlaceholderText(he.contactPage.fullName)).toHaveValue('')
    },
  )

  it('sends the existing backend contract and clears the form after success', async () => {
    vi.useFakeTimers()
    mocks.send.mockResolvedValue({ ok: true, data: { success: true } })
    render(<ContactForm variant="cabinet" />)
    fill()
    fireEvent.submit(screen.getByRole('form', { name: he.pages.help }))
    await act(async () => {})
    expect(screen.getByRole('status')).toHaveTextContent(he.contactPage.sent)
    expect(screen.queryByRole('form')).not.toBeInTheDocument()
    await act(async () => vi.advanceTimersByTimeAsync(2999))
    expect(screen.getByRole('status')).toHaveTextContent(he.contactPage.sent)
    await act(async () => vi.advanceTimersByTimeAsync(1))
    expect(mocks.send).toHaveBeenCalledWith({
      name: 'Test User',
      email: 'test@example.test',
      message: 'Test message',
    })
    expect(screen.getByLabelText(he.contactPage.message)).toHaveValue('')
  })
  it('prevents duplicate submissions and preserves input after failure', async () => {
    let finish: (value: unknown) => void = () => {}
    mocks.send.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve
        }),
    )
    render(<ContactForm />)
    fill()
    const form = screen.getByRole('form', { name: he.contactPage.heading })
    fireEvent.submit(form)
    fireEvent.submit(form)
    expect(mocks.send).toHaveBeenCalledTimes(1)
    finish({ ok: false, error: { kind: 'network' } })
    await waitFor(() => expect(mocks.error).toHaveBeenCalledWith(he.contactPage.error))
    expect(screen.getByLabelText(he.contactPage.message)).toHaveValue(' Test message ')
  })
})

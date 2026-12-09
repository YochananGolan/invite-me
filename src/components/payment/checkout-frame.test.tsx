import { act, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CheckoutFrame } from './checkout-frame'

const session = {
  paymentId: 'purchase-id',
  amount: '49.00',
  thtk: 'test-token',
  iframeUrl: 'https://direct.tranzila.com/test/iframenew.php',
  googlePay: false,
  applePay: false,
}

function notify(message: object) {
  const frame = screen.getByTitle('תשלום עבור חבילת ההודעות') as HTMLIFrameElement
  act(() => {
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: window.location.origin,
        source: frame.contentWindow,
        data: message,
      }),
    )
  })
}

describe('legacy Tranzila frame', () => {
  it('completes only its own purchase', () => {
    const onSuccess = vi.fn()
    render(<CheckoutFrame session={session} onSuccess={onSuccess} onFailure={vi.fn()} />)
    notify({ success: true })
    notify({ success: true, paymentId: 'another-payment' })
    expect(onSuccess).not.toHaveBeenCalled()
    notify({ success: true, paymentId: session.paymentId })
    expect(onSuccess).toHaveBeenCalledOnce()
  })

  it('can display a failure from the existing failure page without a transaction reference', () => {
    const onFailure = vi.fn()
    render(<CheckoutFrame session={session} onSuccess={vi.fn()} onFailure={onFailure} />)
    notify({ error: true })
    expect(onFailure).toHaveBeenCalledOnce()
  })
})

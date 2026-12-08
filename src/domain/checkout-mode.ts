export const CheckoutMode = {
  Simulate: 'simulate',
  Tranzila: 'tranzila',
} as const

export type CheckoutMode = (typeof CheckoutMode)[keyof typeof CheckoutMode]

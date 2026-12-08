export type ProviderTestKind = 'payment' | 'sms' | 'whatsapp'
export interface ProviderTestModes {
  payment: boolean
  sms: boolean
  whatsapp: boolean
}

/** Server-only flags: a requested mock with the wrong project fails closed. */
export function isProviderTestModeEnabled(kind: ProviderTestKind): boolean {
  if (typeof window !== 'undefined') throw new Error('SERVER_ONLY_PROVIDER_CONFIG')
  const flag = {
    payment: 'PAYMENT_TEST_MODE',
    sms: 'SMS_TEST_MODE',
    whatsapp: 'WHATSAPP_TEST_MODE',
  }[kind]
  if (process.env[flag] !== 'true') return false
  const ref = process.env.PROVIDER_TEST_PROJECT_REF
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!ref || !url || new URL(url).hostname !== `${ref}.supabase.co`)
    throw new Error('PROVIDER_TEST_PROJECT_MISMATCH')
  return true
}

export function providerTestModes(): ProviderTestModes {
  return {
    payment: isProviderTestModeEnabled('payment'),
    sms: isProviderTestModeEnabled('sms'),
    whatsapp: isProviderTestModeEnabled('whatsapp'),
  }
}

/** JSON-path filters also include real payments with a null transaction_data. */
export function paymentVisibilityFilter(allowTestPayments = true): string {
  return isProviderTestModeEnabled('payment') && allowTestPayments
    ? 'id.not.is.null'
    : 'transaction_data->>provider_test_mode.is.null,transaction_data->>provider_test_mode.neq.true'
}

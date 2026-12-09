import { createServiceRoleClient } from '../supabase/server'
import { storedCheckoutProduct } from '../../services/payment/plans'
import type { parseLegacyTranzilaResult } from './legacy-tranzila-result'

type PaymentStatus = 'pending' | 'success' | 'failed'
type PaymentResult = NonNullable<ReturnType<typeof parseLegacyTranzilaResult>>

export async function fulfillProviderResult(result: PaymentResult): Promise<PaymentStatus | null> {
  const db = createServiceRoleClient()
  const { data: payment, error } = await db
    .from('transactions')
    .select('id,status,amount,currency,description,transaction_data')
    .eq('id', result.paymentId)
    .maybeSingle()
  if (error) throw new Error('PAYMENT_UNAVAILABLE')
  if (!payment || payment.transaction_data?.provider_test_mode === true) return null
  if (payment.status === 'success' || payment.status === 'failed') return payment.status

  const plan = storedCheckoutProduct(payment.description || '')
  const terminal = payment.transaction_data?.provider_terminal
  if (
    !plan ||
    Number(payment.amount) !== plan.price ||
    result.amount !== plan.price ||
    result.currency !== payment.currency ||
    typeof terminal !== 'string' ||
    !terminal
  ) {
    return 'pending'
  }

  // The existing iframe callback is the legacy source of the result.
  // The RPC keeps quota and the transaction journal in the same operation.
  const { error: updateError } = await db.rpc('fulfill_invitation_payment', {
    p_payment: payment.id,
    p_paid: result.responseCode === '000',
    p_response: result.responseCode,
    p_confirmation: result.confirmationCode,
    p_index: result.index,
    p_payload: { provider_terminal: terminal },
  })
  if (updateError) throw new Error('PAYMENT_UPDATE_FAILED')

  const { data: committed, error: statusError } = await db
    .from('transactions')
    .select('status')
    .eq('id', payment.id)
    .single()
  if (statusError || !committed) throw new Error('PAYMENT_UNAVAILABLE')
  if (committed.status === 'success' || committed.status === 'failed') return committed.status
  return 'pending'
}

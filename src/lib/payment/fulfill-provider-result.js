import { createServiceRoleClient } from '../supabase/server'
import { storedCheckoutProduct } from '../../services/payment/plans'

/** Both legacy callbacks can finish a payment; neither waits for the other. */
export async function fulfillProviderResult(payload) {
  const paymentId = payload.pdesc
  if (typeof paymentId !== 'string' || !/^[0-9a-f-]{36}$/i.test(paymentId))
    throw new Error('UNKNOWN_PAYMENT')
  const db = createServiceRoleClient()
  const { data: payment, error } = await db
    .from('transactions')
    .select('id,status,amount,description,transaction_data')
    .eq('id', paymentId)
    .maybeSingle()
  if (error || !payment) throw new Error('PAYMENT_UNAVAILABLE')
  if (payment.transaction_data?.provider_test_mode === true)
    throw new Error('TEST_PAYMENT_UNAVAILABLE')
  if (payment.status === 'success') return { success: true, paymentId }
  if (payment.status !== 'pending') return { success: false, paymentId }
  const plan = storedCheckoutProduct(payment.description || '')
  const success =
    ['000', '0'].includes(String(payload.Response)) &&
    String(payload.currency ?? '1') === '1' &&
    Number(payload.sum ?? payment.amount) === plan?.price &&
    Number(payment.amount) === plan?.price
  const { error: updateError } = await db.rpc('fulfill_invitation_payment', {
    p_payment: payment.id,
    p_paid: success,
    p_response: String(payload.Response ?? ''),
    p_confirmation: payload.ConfirmationCode == null ? null : String(payload.ConfirmationCode),
    p_index: payload.index == null ? null : String(payload.index),
    // Store receipt metadata only, never card numbers or provider tokens.
    p_payload: { Response: payload.Response, sum: payload.sum, currency: payload.currency },
  })
  if (updateError) throw new Error('PAYMENT_UPDATE_FAILED')
  return { success, paymentId }
}

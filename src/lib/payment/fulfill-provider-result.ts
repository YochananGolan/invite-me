import { createServiceRoleClient } from '../supabase/server'
import { storedCheckoutProduct } from '../../services/payment/plans'
import { parseTranzilaTransactionIndex, verifyTranzilaTransaction } from './tranzila-report'

type PaymentStatus = 'pending' | 'success' | 'failed'

interface PaymentReference {
  paymentId: string
  index: number | null
}

export function getTranzilaPaymentReference(payload: unknown): PaymentReference | null {
  if (!payload || typeof payload !== 'object' || !('pdesc' in payload)) return null
  const paymentId = payload.pdesc
  if (
    typeof paymentId !== 'string' ||
    !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(paymentId)
  )
    return null
  return {
    paymentId,
    index: parseTranzilaTransactionIndex('index' in payload ? payload.index : null),
  }
}

export async function fulfillProviderResult({
  paymentId,
  index,
}: PaymentReference): Promise<PaymentStatus | null> {
  const db = createServiceRoleClient()
  const { data: payment, error } = await db
    .from('transactions')
    .select('id,status,amount,description,transaction_data')
    .eq('id', paymentId)
    .maybeSingle()
  if (error) throw new Error('PAYMENT_UNAVAILABLE')
  if (!payment || payment.transaction_data?.provider_test_mode === true) return null
  if (payment.status === 'success' || payment.status === 'failed') return payment.status

  const plan = storedCheckoutProduct(payment.description || '')
  const terminal = payment.transaction_data?.provider_terminal
  if (
    index === null ||
    !plan ||
    Number(payment.amount) !== plan.price ||
    typeof terminal !== 'string'
  )
    return 'pending'

  const verified = await verifyTranzilaTransaction({
    terminal,
    index,
    orderId: paymentId,
    amount: plan.price,
  })
  if (!verified) return 'pending'

  const { error: updateError } = await db.rpc('fulfill_invitation_payment', {
    p_payment: payment.id,
    p_paid: verified.approved,
    p_response: verified.responseCode,
    p_confirmation: verified.confirmationCode,
    p_index: String(index),
    p_payload: { provider_terminal: terminal },
  })
  if (updateError) throw new Error('PAYMENT_UPDATE_FAILED')

  // Read the committed state because a concurrent callback may have processed it first.
  const { data: committed, error: statusError } = await db
    .from('transactions')
    .select('status')
    .eq('id', payment.id)
    .single()
  if (statusError || !committed) throw new Error('PAYMENT_UNAVAILABLE')
  if (committed.status === 'success' || committed.status === 'failed') return committed.status
  return 'pending'
}

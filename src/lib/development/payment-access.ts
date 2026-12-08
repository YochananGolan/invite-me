import type { SupabaseClient } from '@supabase/supabase-js'
import { paymentVisibilityFilter } from './provider-test-mode'

export async function hasSuccessfulPayment(
  db: SupabaseClient,
  eventId: string,
  ownerId: string,
  { allowTestPayments = true }: { allowTestPayments?: boolean } = {},
): Promise<boolean> {
  const result = await db
    .from('transactions')
    .select('id')
    .eq('event_id', eventId)
    .eq('user_id', ownerId)
    .eq('status', 'success')
    .or(paymentVisibilityFilter(allowTestPayments))
    .limit(1)
    .maybeSingle()
  if (result.error) throw new Error('PAYMENT_LOOKUP_FAILED')
  return Boolean(result.data)
}

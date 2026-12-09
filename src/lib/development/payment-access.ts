import { findInvitationPlan } from '../../services/payment/plans'
import { isProviderTestModeEnabled } from './provider-test-mode'

interface PaymentEvent {
  selected_plan?: string | null
  allowed_guests?: number | null
  event_details?: { provider_test_payment?: boolean } | null
}

export function hasPaidEventPackage(
  event: PaymentEvent,
  allowTestPayments = isProviderTestModeEnabled('payment'),
): boolean {
  const plan = findInvitationPlan(event.selected_plan ?? '')
  return Boolean(
    plan &&
    plan.id !== 'addon' &&
    (event.allowed_guests ?? 0) >= plan.messages &&
    (event.event_details?.provider_test_payment !== true || allowTestPayments),
  )
}

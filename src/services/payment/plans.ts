import { ADDON_MESSAGES, ADDON_PRICE, MAX_ADDON_QUANTITY } from '@/domain/guest-resend'

export interface InvitationPlan {
  id: 'basic' | 'standard' | 'premium' | 'luxury' | 'addon'
  messages: number
  price: number
}

// Approved Figma 821:116711, confirmed by the owner on 2026-10-15.
export const INVITATION_PLANS: readonly InvitationPlan[] = [
  { id: 'basic', messages: 50, price: 49 },
  { id: 'standard', messages: 200, price: 149 },
  { id: 'premium', messages: 350, price: 199 },
  { id: 'luxury', messages: 500, price: 259 },
  { id: 'addon', messages: ADDON_MESSAGES, price: ADDON_PRICE },
]

export function findInvitationPlan(id: string): InvitationPlan | undefined {
  return INVITATION_PLANS.find((plan) => plan.id === id)
}

export function checkoutProduct(
  planId: string,
  quantity = 1,
): { description: string; price: number; messages: number; isAddon: boolean } | null {
  const plan = findInvitationPlan(planId)
  if (
    !plan ||
    !Number.isSafeInteger(quantity) ||
    quantity < 1 ||
    quantity > MAX_ADDON_QUANTITY ||
    (planId !== 'addon' && quantity !== 1)
  )
    return null
  return {
    description: planId === 'addon' ? `addon:${quantity}` : planId,
    price: plan.price * quantity,
    messages: plan.messages * quantity,
    isAddon: planId === 'addon',
  }
}

export function storedCheckoutProduct(description: string): ReturnType<typeof checkoutProduct> {
  const addon = /^addon:([1-9][0-9]?|100)$/.exec(description)
  return addon
    ? checkoutProduct('addon', Number(addon[1]))
    : description === 'addon'
      ? null
      : checkoutProduct(description)
}

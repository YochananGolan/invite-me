import { ApiErrorKind, type ApiResult } from '@/lib/api'
import { isLocalProviderMockEnabled } from '@/lib/development/local-provider-mode'
import { eventRepository } from '@/services/events/event-repository'
import { guestRepository } from '@/services/guests/guest-repository'
import { findInvitationPlan } from '@/services/payment/plans'
import { EventStatus } from '@/services/shared/contract-constants'
import type { PaymentStatus } from '@/services/payment/checkout-service'
import type { SendSmsRequest } from '@/services/messaging/send-sms-request'
import type { SendSmsResponse } from '@/services/messaging/send-sms-response'
import type { SendWhatsAppInviteRequest } from '@/services/messaging/whatsapp-invite-request'
import type { SendWhatsAppInviteResponse } from '@/services/messaging/whatsapp-invite-response'
import type { GuestResendResult } from '@/services/guests/guest-resend-service'
import { ADDON_MESSAGES, MAX_ADDON_QUANTITY } from '@/domain/guest-resend'

const STORAGE_PREFIX = 'meet-m:local-provider-mock:v1:'

interface MockReceipt {
  ownerId: string
  planId: string
  sms: string[]
  whatsapp: string[]
  completed: boolean
  addonMessages?: number
  repeatCount?: number
  lastChannels?: Record<string, 'sms' | 'whatsapp'>
}

export interface MockCheckoutSession {
  mode: 'mock'
}

function failure<T>(): ApiResult<T> {
  return {
    ok: false,
    error: { kind: ApiErrorKind.Contract, message: 'Local provider mock is unavailable.' },
  }
}

function readReceipt(eventId: string): MockReceipt | null {
  const raw: unknown = JSON.parse(window.localStorage.getItem(STORAGE_PREFIX + eventId) ?? 'null')
  if (typeof raw !== 'object' || raw === null) return null
  const value = raw as Record<string, unknown>
  if (
    typeof value.ownerId !== 'string' ||
    typeof value.planId !== 'string' ||
    !Array.isArray(value.sms) ||
    !value.sms.every((id) => typeof id === 'string') ||
    !Array.isArray(value.whatsapp) ||
    !value.whatsapp.every((id) => typeof id === 'string') ||
    typeof value.completed !== 'boolean'
  )
    return null
  return {
    ownerId: value.ownerId,
    planId: value.planId,
    sms: value.sms,
    whatsapp: value.whatsapp,
    completed: value.completed,
    addonMessages:
      Number.isSafeInteger(value.addonMessages) && Number(value.addonMessages) >= 0
        ? Number(value.addonMessages)
        : 0,
    repeatCount:
      Number.isSafeInteger(value.repeatCount) && Number(value.repeatCount) >= 0
        ? Number(value.repeatCount)
        : 0,
    lastChannels:
      value.lastChannels && typeof value.lastChannels === 'object'
        ? (Object.fromEntries(
            Object.entries(value.lastChannels).filter(
              ([, channel]) => channel === 'sms' || channel === 'whatsapp',
            ),
          ) as Record<string, 'sms' | 'whatsapp'>)
        : {},
  }
}

function writeReceipt(eventId: string, receipt: MockReceipt): void {
  window.localStorage.setItem(STORAGE_PREFIX + eventId, JSON.stringify(receipt))
}

export async function startLocalMockCheckout(
  eventId: string,
  planId: string,
): Promise<ApiResult<MockCheckoutSession>> {
  if (!isLocalProviderMockEnabled()) return failure()
  try {
    const plan = findInvitationPlan(planId)
    if (!plan) return failure()
    const [event, guests] = await Promise.all([
      eventRepository.getEvent(eventId),
      guestRepository.listGuestsForEvent(eventId),
    ])
    if (
      !event.ok ||
      !event.data ||
      !guests.ok ||
      guests.data.length === 0 ||
      guests.data.length > plan.messages
    )
      return failure()
    // Active now means a saved invitation; it does not prove payment or delivery.
    if (
      (event.data.status !== EventStatus.Draft && event.data.status !== EventStatus.Active) ||
      event.data.messages_sent_count > 0 ||
      (event.data.selected_plan && event.data.event_details?.local_mock_checkout !== true)
    )
      return failure()
    // Confirm browser storage is writable before persisting the package selection.
    const storage = window.localStorage
    const probe = STORAGE_PREFIX + 'probe'
    storage.setItem(probe, '1')
    storage.removeItem(probe)
    const saved = await eventRepository.updateEvent(eventId, {
      selected_plan: plan.id,
      allowed_guests: plan.messages,
      event_details: {
        ...(event.data.event_details ?? {}),
        checkout_required: true,
        local_mock_checkout: true,
        progress_step: 4,
      },
    })
    if (!saved.ok) return saved
    writeReceipt(eventId, {
      ownerId: event.data.user_id,
      planId: plan.id,
      sms: [],
      whatsapp: [],
      completed: false,
    })
    return { ok: true, data: { mode: 'mock' } }
  } catch {
    return failure()
  }
}

export async function getLocalMockPaymentStatus(
  eventId: string,
): Promise<ApiResult<PaymentStatus>> {
  if (!isLocalProviderMockEnabled()) return failure()
  try {
    const event = await eventRepository.getEvent(eventId)
    if (!event.ok || !event.data) return failure()
    const receipt = readReceipt(eventId)
    const plan = receipt && findInvitationPlan(receipt.planId)
    const paid = Boolean(
      receipt &&
      plan &&
      receipt.ownerId === event.data.user_id &&
      receipt.planId === event.data.selected_plan &&
      event.data.event_details?.local_mock_checkout === true,
    )
    return {
      ok: true,
      data: {
        status: paid ? 'success' : 'unpaid',
        planId: paid && receipt ? receipt.planId : null,
        isMock: true,
      },
    }
  } catch {
    return failure()
  }
}

interface MockSendResult {
  sent: number
  skipped: number
}

async function sendLocalMessages(
  eventId: string,
  channel: 'sms' | 'whatsapp',
  guestIds?: readonly string[],
): Promise<ApiResult<MockSendResult>> {
  if (!isLocalProviderMockEnabled()) return failure()
  try {
    const payment = await getLocalMockPaymentStatus(eventId)
    if (!payment.ok || payment.data.status !== 'success') return failure()
    const listed = await guestRepository.listGuestsForEvent(eventId)
    const receipt = readReceipt(eventId)
    const plan = receipt && findInvitationPlan(receipt.planId)
    if (!listed.ok || !receipt || !plan) return failure()
    const requested = guestIds ? [...new Set(guestIds)] : listed.data.map((guest) => guest.id)
    const owned = listed.data.filter((guest) => requested.includes(guest.id))
    if (
      owned.length === 0 ||
      owned.length !== requested.length ||
      owned.some((guest) => !guest.phone)
    )
      return failure()
    const pending = requested.filter((id) => !receipt[channel].includes(id))
    if (
      receipt.sms.length + receipt.whatsapp.length + (receipt.repeatCount ?? 0) + pending.length >
      plan.messages + (receipt.addonMessages ?? 0)
    )
      return failure()
    writeReceipt(eventId, {
      ...receipt,
      [channel]: [...receipt[channel], ...pending],
      lastChannels: {
        ...receipt.lastChannels,
        ...Object.fromEntries(pending.map((id) => [id, channel])),
      },
    })
    return { ok: true, data: { sent: pending.length, skipped: requested.length - pending.length } }
  } catch {
    return failure()
  }
}

export async function sendLocalMockSms(
  request: SendSmsRequest,
): Promise<ApiResult<SendSmsResponse>> {
  if (!request.eventId || request.guests.some((guest) => !guest.id)) return failure()
  const ids = request.guests.flatMap((guest) => (guest.id ? [guest.id] : []))
  const sent = await sendLocalMessages(request.eventId, 'sms', ids)
  if (!sent.ok) return sent
  return {
    ok: true,
    data: {
      success: true,
      sent: sent.data.sent,
      failed: 0,
      skippedDuplicates: sent.data.skipped,
      results: [],
      errors: [],
      updatedMessagesSentCount: null,
    },
  }
}

export async function sendLocalMockWhatsApp(
  request: SendWhatsAppInviteRequest,
): Promise<ApiResult<SendWhatsAppInviteResponse>> {
  const ids = request.guestIds ?? (request.guestId ? [request.guestId] : undefined)
  const sent = await sendLocalMessages(request.eventId, 'whatsapp', ids)
  if (!sent.ok) return sent
  return {
    ok: true,
    data: { sent: sent.data.sent, queued: 0, failed: [], skipped: sent.data.skipped },
  }
}

export function completeLocalMockFlow(eventId: string): boolean {
  if (!isLocalProviderMockEnabled()) return false
  try {
    const receipt = readReceipt(eventId)
    if (!receipt || receipt.sms.length + receipt.whatsapp.length === 0) return false
    writeReceipt(eventId, { ...receipt, completed: true })
    return true
  } catch {
    return false
  }
}

export function isLocalMockFlowComplete(eventId: string): boolean {
  if (!isLocalProviderMockEnabled()) return false
  try {
    return readReceipt(eventId)?.completed === true
  } catch {
    return false
  }
}

export function localMockGuestChannel(eventId: string, guestId: string): 'sms' | 'whatsapp' | null {
  if (!isLocalProviderMockEnabled()) return null
  try {
    const receipt = readReceipt(eventId)
    if (!receipt) return null
    const recorded = receipt.lastChannels?.[guestId]
    if (recorded) return recorded
    const sms = receipt.sms.includes(guestId),
      whatsapp = receipt.whatsapp.includes(guestId)
    return sms === whatsapp ? null : sms ? 'sms' : 'whatsapp'
  } catch {
    return null
  }
}

export function localMockBalance(eventId: string): number | null {
  if (!isLocalProviderMockEnabled()) return null
  try {
    const receipt = readReceipt(eventId),
      plan = receipt && findInvitationPlan(receipt.planId)
    return receipt && plan
      ? Math.max(
          0,
          plan.messages +
            (receipt.addonMessages ?? 0) -
            receipt.sms.length -
            receipt.whatsapp.length -
            (receipt.repeatCount ?? 0),
        )
      : null
  } catch {
    return null
  }
}

export async function resendLocalMockGuests(
  eventId: string,
  guestIds: string[],
): Promise<ApiResult<GuestResendResult>> {
  const payment = await getLocalMockPaymentStatus(eventId)
  if (!payment.ok || payment.data.status !== 'success') return failure()
  const receipt = readReceipt(eventId),
    balance = localMockBalance(eventId)
  if (
    !receipt ||
    balance === null ||
    balance < guestIds.length ||
    guestIds.some((id) => !localMockGuestChannel(eventId, id))
  )
    return failure()
  writeReceipt(eventId, { ...receipt, repeatCount: (receipt.repeatCount ?? 0) + guestIds.length })
  return {
    ok: true,
    data: {
      state: 'complete',
      sent: guestIds.length,
      failed: 0,
      unknown: 0,
      sentIds: guestIds,
      failedIds: [],
      unknownIds: [],
      remaining: balance - guestIds.length,
    },
  }
}

export async function buyLocalMockAddon(
  eventId: string,
  quantity: number,
): Promise<ApiResult<MockCheckoutSession>> {
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > MAX_ADDON_QUANTITY)
    return failure()
  const payment = await getLocalMockPaymentStatus(eventId)
  if (!payment.ok || payment.data.status !== 'success') return failure()
  const receipt = readReceipt(eventId)
  if (!receipt) return failure()
  writeReceipt(eventId, {
    ...receipt,
    addonMessages: (receipt.addonMessages ?? 0) + quantity * ADDON_MESSAGES,
  })
  return { ok: true, data: { mode: 'mock' } }
}

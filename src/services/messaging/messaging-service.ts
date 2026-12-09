import { apiGet, apiPost } from '@/lib/api'
import type { ApiResult } from '@/lib/api'
import type { SendSmsRequest } from './send-sms-request'
import type { SendSmsResponse } from './send-sms-response'
import type { SendWhatsAppInviteRequest } from './whatsapp-invite-request'
import type { SendWhatsAppInviteResponse } from './whatsapp-invite-response'
import type { CreateEventGroupRequest, EventGroupStatusRequest } from './event-group-request'
import type { CreateEventGroupResponse, EventGroupStatusResponse } from './event-group-response'

/**
 * Thin typed adapter over the messaging endpoints. Every method targets the
 * same-origin `/api/*` backend (bearer attached by the shared client when a
 * session exists). The frontend NEVER calls ActiveTrail / GreenAPI / Meta
 * directly — only its own backend routes, which hold the provider secrets.
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function num(value: unknown): number {
  return typeof value === 'number' ? value : 0
}

function arr(value: unknown): ReadonlyArray<unknown> {
  return Array.isArray(value) ? value : []
}

function parseSendSms(raw: unknown): SendSmsResponse {
  if (!isRecord(raw) || typeof raw.success !== 'boolean') {
    throw new Error('Expected { success: boolean }.')
  }
  return {
    success: raw.success,
    sent: num(raw.sent),
    failed: num(raw.failed),
    skippedDuplicates: num(raw.skippedDuplicates),
    results: arr(raw.results),
    errors: arr(raw.errors),
    updatedMessagesSentCount:
      typeof raw.updatedMessagesSentCount === 'number' ? raw.updatedMessagesSentCount : null,
  }
}

function parseWhatsAppInvite(raw: unknown): SendWhatsAppInviteResponse {
  if (!isRecord(raw) || typeof raw.sent !== 'number') {
    throw new Error('Expected { sent: number }.')
  }
  return {
    queued: num(raw.queued),
    sent: raw.sent,
    failed: arr(raw.failed),
    results: raw.results !== undefined ? arr(raw.results) : undefined,
    total: typeof raw.total === 'number' ? raw.total : undefined,
    skipped: typeof raw.skipped === 'number' ? raw.skipped : undefined,
    updatedMessagesSentCount:
      typeof raw.updatedMessagesSentCount === 'number' ? raw.updatedMessagesSentCount : undefined,
    message: typeof raw.message === 'string' ? raw.message : undefined,
  }
}

function str(value: unknown): string | null {
  return typeof value === 'string' ? value : null
}

function parseCreateEventGroup(raw: unknown): CreateEventGroupResponse {
  if (!isRecord(raw) || typeof raw.created !== 'boolean') {
    throw new Error('Expected { created: boolean }.')
  }
  return {
    created: raw.created,
    reused: typeof raw.reused === 'boolean' ? raw.reused : false,
    groupId: str(raw.groupId),
    groupName: str(raw.groupName),
    groupInviteLink: str(raw.groupInviteLink),
    added: num(raw.added),
    failed: arr(raw.failed),
    skipped: num(raw.skipped),
    results: raw.results !== undefined ? arr(raw.results) : undefined,
    total: typeof raw.total === 'number' ? raw.total : undefined,
    message: typeof raw.message === 'string' ? raw.message : undefined,
  }
}

function parseEventGroupStatus(raw: unknown): EventGroupStatusResponse {
  if (!isRecord(raw) || typeof raw.hasGroup !== 'boolean') {
    throw new Error('Expected { hasGroup: boolean }.')
  }
  return {
    hasGroup: raw.hasGroup,
    recovered: typeof raw.recovered === 'boolean' ? raw.recovered : false,
    groupId: raw.groupId !== undefined ? str(raw.groupId) : undefined,
    groupName: raw.groupName !== undefined ? str(raw.groupName) : undefined,
    groupInviteLink: raw.groupInviteLink !== undefined ? str(raw.groupInviteLink) : undefined,
    expectedName: typeof raw.expectedName === 'string' ? raw.expectedName : undefined,
    reason: typeof raw.reason === 'string' ? raw.reason : undefined,
  }
}

export const messagingService = {
  sendSms(request: SendSmsRequest): Promise<ApiResult<SendSmsResponse>> {
    // Mutation, no idempotency key → never auto-retried after a timeout.
    return apiPost<SendSmsResponse>('/api/send-sms', request, { parse: parseSendSms })
  },

  sendWhatsAppEventInvite(
    request: SendWhatsAppInviteRequest,
  ): Promise<ApiResult<SendWhatsAppInviteResponse>> {
    return apiPost<SendWhatsAppInviteResponse>('/api/whatsapp/send-event-invite', request, {
      parse: parseWhatsAppInvite,
      timeoutMs: 300_000,
      retry: 0,
    })
  },

  createEventGroup(request: CreateEventGroupRequest): Promise<ApiResult<CreateEventGroupResponse>> {
    return apiPost<CreateEventGroupResponse>('/api/greenapi/create-event-group', request, {
      parse: parseCreateEventGroup,
    })
  },

  getEventGroupStatus(
    request: EventGroupStatusRequest,
  ): Promise<ApiResult<EventGroupStatusResponse>> {
    return apiGet<EventGroupStatusResponse>('/api/greenapi/event-group-status', {
      query: { eventId: request.eventId },
      parse: parseEventGroupStatus,
    })
  },
}

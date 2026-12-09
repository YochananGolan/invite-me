import { apiPost, type ApiResult } from '@/lib/api'

function isConnectUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false
  try {
    const url = new URL(value)
    return (
      url.origin === 'https://wa.me' &&
      !url.username &&
      !url.password &&
      !url.hash &&
      /^\/\d{8,15}$/.test(url.pathname) &&
      url.search === ''
    )
  } catch {
    return false
  }
}

export interface WhatsAppImportStatus {
  requiresPhone?: boolean
  activeSessions: number
  connectUrl?: string
  expiresInSeconds?: number
}
export function manageWhatsAppImport(
  eventId: string,
  action: 'connect' | 'status' | 'disconnect',
): Promise<ApiResult<WhatsAppImportStatus>> {
  return apiPost(
    '/api/greenapi/guest-import',
    { eventId, action },
    {
      timeoutMs: 60_000,
      retry: 0,
      parse(raw: unknown): WhatsAppImportStatus {
        if (
          !raw ||
          typeof raw !== 'object' ||
          !('activeSessions' in raw) ||
          typeof raw.activeSessions !== 'number'
        )
          throw new Error('INVALID_IMPORT_STATUS')
        const value = raw as Record<string, unknown>
        if (
          action === 'connect' &&
          value.requiresPhone !== true &&
          (!isConnectUrl(value.connectUrl) || value.expiresInSeconds !== 86400)
        )
          throw new Error('INVALID_CONNECT_URL')
        return {
          activeSessions: raw.activeSessions,
          ...(value.requiresPhone === true ? { requiresPhone: true } : {}),
          ...(action === 'connect' && value.requiresPhone !== true
            ? { connectUrl: String(value.connectUrl), expiresInSeconds: 86400 }
            : {}),
        }
      },
    },
  )
}

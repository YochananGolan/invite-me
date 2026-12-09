import { apiPost, type ApiResult } from '@/lib/api'

export interface ContactMessage {
  name: string
  email: string
  message: string
}

export function sendContactMessage(message: ContactMessage): Promise<ApiResult<{ success: true }>> {
  return apiPost('/api/contact', message, {
    parse: (raw) => {
      if (!raw || typeof raw !== 'object' || !('success' in raw) || raw.success !== true)
        throw new Error('Expected successful contact response')
      return { success: true }
    },
  })
}

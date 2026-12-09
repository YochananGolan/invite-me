import { apiPost } from '@/lib/api'
import type { ApiResult } from '@/lib/api'
import type { CheckEmailRequest } from './check-email-request'
import type { CheckEmailResponse, CheckEmailUser } from './check-email-response'
import type { LoginRequest } from './login-request'
import type { LoginResponse, LoginUser } from './login-response'
import type { ResetPasswordRequest } from './reset-password-request'
import type { ResetPasswordResponse } from './reset-password-response'

/**
 * Thin typed adapter over the auth endpoints. No business logic, no Supabase —
 * every method targets the same-origin `/api/*` backend through the shared
 * client and returns a discriminated `ApiResult`.
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function parseUser(value: unknown): CheckEmailUser & LoginUser {
  if (!isRecord(value) || typeof value.id !== 'string') {
    throw new Error('Expected a user with a string id.')
  }
  const email = value.email
  return { id: value.id, email: typeof email === 'string' ? email : null }
}

function parseCheckEmail(raw: unknown): CheckEmailResponse {
  if (!isRecord(raw) || typeof raw.exists !== 'boolean') {
    throw new Error('Expected { exists: boolean }.')
  }
  return {
    exists: raw.exists,
    user: raw.user !== undefined ? parseUser(raw.user) : undefined,
    skipped: typeof raw.skipped === 'boolean' ? raw.skipped : undefined,
    error: typeof raw.error === 'string' ? raw.error : undefined,
  }
}

function parseLogin(raw: unknown): LoginResponse {
  if (!isRecord(raw) || typeof raw.success !== 'boolean') {
    throw new Error('Expected { success: boolean }.')
  }
  if (raw.success === true) {
    return {
      success: true,
      exists: true,
      user: parseUser(raw.user),
    }
  }
  if (raw.code !== 'user_not_found' || typeof raw.message !== 'string') {
    throw new Error('Expected a user_not_found failure shape.')
  }
  return { success: false, exists: false, code: 'user_not_found', message: raw.message }
}

function parseResetPassword(raw: unknown): ResetPasswordResponse {
  if (!isRecord(raw)) {
    throw new Error('Expected a JSON object.')
  }
  return { data: raw.data }
}

export const authService = {
  checkEmail(email: string): Promise<ApiResult<CheckEmailResponse>> {
    const body: CheckEmailRequest = { email }
    return apiPost<CheckEmailResponse>('/api/auth/check-email', body, { parse: parseCheckEmail })
  },

  login(email: string): Promise<ApiResult<LoginResponse>> {
    const body: LoginRequest = { email }
    return apiPost<LoginResponse>('/api/auth/login', body, { parse: parseLogin })
  },

  resetPassword(email: string, redirectTo?: string): Promise<ApiResult<ResetPasswordResponse>> {
    const body: ResetPasswordRequest = { email, redirectTo }
    return apiPost<ResetPasswordResponse>('/api/auth/reset-password', body, {
      parse: parseResetPassword,
    })
  },
}

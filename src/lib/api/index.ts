/**
 * Public barrel for the shared frontend API client. Feature adapters import
 * from `@/lib/api` rather than reaching into individual files.
 */
export { apiRequest, apiGet, apiPost } from './api-client'
export type { ApiRequestOptions, HttpMethod } from './api-client'
export { ApiErrorKind } from './api-error'
export type { ApiError } from './api-error'
export type { ApiResult } from './result'
export { getApiBaseUrl, getGuestBaseUrl, resolveUrl, isTrustedBackendTarget } from './api-config'
export { getAccessToken } from './token'

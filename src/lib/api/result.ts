import type { ApiError } from './api-error'

/**
 * Result of an API call. Adapters return this discriminated union rather than
 * throwing, so callers branch on `ok` and get either typed `data` or a
 * normalized `ApiError`. No raw fetch error ever escapes the client.
 */
export type ApiResult<T> =
  { readonly ok: true; readonly data: T } | { readonly ok: false; readonly error: ApiError }

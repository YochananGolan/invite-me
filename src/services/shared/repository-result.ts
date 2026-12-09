import type { PostgrestError } from '@supabase/supabase-js'

import { ApiErrorKind } from '@/lib/api'
import type { ApiError, ApiResult } from '@/lib/api'

/**
 * Shared result/error contract for the DIRECT-Supabase repositories.
 *
 * Repositories reuse the SAME `ApiResult<T>` / `ApiError` contract as the HTTP
 * adapters (src/lib/api) so components/stores branch on one error model
 * regardless of whether a read went through the Next API or the direct Supabase
 * boundary. There is intentionally no parallel repository-only error type.
 */
export { ApiErrorKind } from '@/lib/api'
export type { ApiError, ApiResult } from '@/lib/api'

/**
 * PostgREST SQLSTATE-ish codes we branch on. PGRST1xx are PostgREST protocol
 * codes; `42501` is the Postgres `insufficient_privilege` SQLSTATE an RLS
 * denial surfaces as. Kept as named constants to avoid magic strings.
 */
const POSTGREST_INSUFFICIENT_PRIVILEGE = '42501'
/** PostgREST: ".single()/.maybeSingle() expected one row, got zero/many". */
const POSTGREST_NO_ROWS = 'PGRST116'

/**
 * Map a `@supabase/supabase-js` `PostgrestError` into the shared `ApiError`:
 * - RLS / permission denial (`42501`, or an auth-ish message) → `kind:'auth'`.
 * - no-rows from a single-row expectation (`PGRST116`) → `kind:'contract'`
 *   (the caller asked for exactly one row and got none; `maybeSingle` avoids
 *   this, so it means a genuine shape mismatch).
 * - everything else → `kind:'unknown'`, carrying the PG `code` for logging.
 *
 * The raw error goes into `details` for logging only — never rendered to users.
 */
export function mapSupabaseError(error: PostgrestError): ApiError {
  const code = error.code || undefined
  if (
    ['TABLE_CAPACITY_EXCEEDED', 'INVALID_TABLE_NUMBER', 'TABLES_OCCUPIED'].includes(error.message)
  )
    return {
      kind: ApiErrorKind.Contract,
      code,
      message: error.message,
      details: error,
    }

  if (code === POSTGREST_INSUFFICIENT_PRIVILEGE) {
    return {
      kind: ApiErrorKind.Auth,
      message: 'You do not have permission to access this resource.',
      code,
      details: error,
    }
  }

  if (code === POSTGREST_NO_ROWS) {
    return {
      kind: ApiErrorKind.Contract,
      message: 'The requested record was not found.',
      code,
      details: error,
    }
  }

  return {
    kind: ApiErrorKind.Unknown,
    message: 'A database error occurred.',
    code,
    details: error,
  }
}

/** Convenience constructor for the common `{ ok: false, error }` branch. */
export function supabaseFailure<T>(error: PostgrestError): ApiResult<T> {
  return { ok: false, error: mapSupabaseError(error) }
}

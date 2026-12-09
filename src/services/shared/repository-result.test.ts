import { describe, expect, it } from 'vitest'
import type { PostgrestError } from '@supabase/supabase-js'

import { ApiErrorKind } from '@/lib/api'
import { mapSupabaseError, supabaseFailure } from './repository-result'

/**
 * Pure unit tests for the Supabase→ApiError mapper. No HTTP/DB here — the mapper
 * is a plain function; the repository suites cover the HTTP-boundary wiring.
 */

function pgError(partial: Partial<PostgrestError>): PostgrestError {
  return {
    name: 'PostgrestError',
    message: 'err',
    details: '',
    hint: '',
    code: '',
    ...partial,
  } as PostgrestError
}

describe('mapSupabaseError', () => {
  it('maps an RLS/insufficient-privilege (42501) error to kind:auth', () => {
    const mapped = mapSupabaseError(pgError({ code: '42501', message: 'permission denied' }))
    expect(mapped.kind).toBe(ApiErrorKind.Auth)
    expect(mapped.code).toBe('42501')
  })

  it('maps a PGRST116 (no rows for single) error to kind:contract', () => {
    const mapped = mapSupabaseError(pgError({ code: 'PGRST116', message: 'no rows' }))
    expect(mapped.kind).toBe(ApiErrorKind.Contract)
    expect(mapped.code).toBe('PGRST116')
  })

  it('maps any other PostgREST error to kind:unknown and keeps the PG code', () => {
    const mapped = mapSupabaseError(pgError({ code: '23505', message: 'duplicate key' }))
    expect(mapped.kind).toBe(ApiErrorKind.Unknown)
    expect(mapped.code).toBe('23505')
  })

  it('tolerates an empty code (undefined code, kind:unknown)', () => {
    const mapped = mapSupabaseError(pgError({ code: '' }))
    expect(mapped.kind).toBe(ApiErrorKind.Unknown)
    expect(mapped.code).toBeUndefined()
  })

  it('never leaks the raw error as the user message (keeps it in details)', () => {
    const raw = pgError({ code: '42501', message: 'permission denied for table events' })
    const mapped = mapSupabaseError(raw)
    expect(mapped.message).not.toContain('permission denied for table events')
    expect(mapped.details).toBe(raw)
  })
})

describe('supabaseFailure', () => {
  it('wraps the mapped error in an ApiResult failure', () => {
    const result = supabaseFailure(pgError({ code: '42501' }))
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.kind).toBe(ApiErrorKind.Auth)
  })
})

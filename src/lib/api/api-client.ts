import { ApiErrorKind, type ApiError } from './api-error'
import { getAccessToken } from './token'
import { isTrustedBackendTarget, resolveUrl } from './api-config'
import type { ApiResult } from './result'

/**
 * The single shared frontend API client. Every feature adapter goes through
 * `apiRequest` (or the `apiGet`/`apiPost` helpers) — components never hand-roll
 * fetch, Authorization headers, timeouts or retries.
 *
 * Responsibilities (issue #4 acceptance criteria):
 *  - resolve URL via api-config (default same-origin `/api`, overridable seam);
 *  - attach `Authorization: Bearer` ONLY when the target is the trusted backend
 *    (same-origin `/api`), NEVER to any other origin;
 *  - enforce a request timeout via AbortController;
 *  - retry policy: GET MAY retry; a mutation (POST/PUT/PATCH/DELETE) is NEVER
 *    auto-retried after a failure unless the caller opts in with an
 *    idempotency key;
 *  - normalize every failure into the discriminated `ApiError` — no raw fetch
 *    error reaches a caller.
 */

const DEFAULT_TIMEOUT_MS = 15000
const DEFAULT_GET_RETRIES = 1
const DEFAULT_RETRY_BACKOFF_MS = 200

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

const MUTATION_METHODS: ReadonlySet<HttpMethod> = new Set<HttpMethod>([
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
])

export interface ApiRequestOptions<T> {
  /** endpoint path (e.g. '/api/auth/login') or an absolute URL. */
  readonly path: string
  readonly method: HttpMethod
  /** JSON-serializable request body for mutations. */
  readonly body?: unknown
  /** query params appended to the URL. */
  readonly query?: Readonly<Record<string, string | number | boolean | undefined>>
  /** per-call timeout override (ms). */
  readonly timeoutMs?: number
  /**
   * Max auto-retries. For GET this defaults to 1. For mutations it is FORCED
   * to 0 unless `idempotencyKey` is set — a mutation after a timeout must not
   * be blindly re-fired (issue #4). Callers cannot override this guard.
   */
  readonly retry?: number
  /**
   * Opt-in idempotency key. Presence is what allows a mutation to retry at all;
   * it is also sent as the `Idempotency-Key` header so the backend can dedupe.
   */
  readonly idempotencyKey?: string
  /**
   * Shape guard: validate/narrow the parsed JSON into `T`. Throwing (or any
   * failure signalled by returning via throw) maps to `kind:'contract'`.
   */
  readonly parse: (raw: unknown) => T
}

/** Build the final URL (absolute passthrough, otherwise base + path) + query. */
function buildUrl(
  path: string,
  query?: ApiRequestOptions<unknown>['query'],
): { url: string; targetForTrust: string } {
  const isAbsolute = /^[a-z][a-z0-9+.-]*:\/\//i.test(path)
  const base = isAbsolute ? path : resolveUrl(path)
  if (!query) {
    return { url: base, targetForTrust: base }
  }
  const entries = Object.entries(query).filter(([, value]) => value !== undefined)
  if (entries.length === 0) {
    return { url: base, targetForTrust: base }
  }
  const search = new URLSearchParams()
  for (const [key, value] of entries) {
    search.append(key, String(value))
  }
  const separator = base.includes('?') ? '&' : '?'
  const url = `${base}${separator}${search.toString()}`
  return { url, targetForTrust: base }
}

/** Parse a possibly-JSON error body into a machine code + safe message. */
async function extractErrorMeta(
  response: Response,
): Promise<{ code?: string; message?: string; details?: unknown }> {
  try {
    const raw: unknown = await response.clone().json()
    if (raw && typeof raw === 'object') {
      const record = raw as Record<string, unknown>
      const code =
        typeof record.code === 'string'
          ? record.code
          : typeof record.error === 'string'
            ? record.error
            : undefined
      const message =
        typeof record.message === 'string'
          ? record.message
          : typeof record.error === 'string'
            ? record.error
            : undefined
      return { code, message, details: raw }
    }
  } catch {
    // Non-JSON error body — fall through to a status-based message.
  }
  return {}
}

function httpError(
  response: Response,
  meta: Awaited<ReturnType<typeof extractErrorMeta>>,
): ApiError {
  const isAuth = response.status === 401 || response.status === 403
  return {
    kind: isAuth ? ApiErrorKind.Auth : ApiErrorKind.Http,
    status: response.status,
    code: meta.code,
    message: meta.message ?? `Request failed with status ${response.status}`,
    details: meta.details,
  }
}

function contractError(message: string, details?: unknown): ApiError {
  return { kind: ApiErrorKind.Contract, message, details }
}

function failureFromThrown(thrown: unknown): ApiError {
  if (thrown instanceof DOMException && thrown.name === 'AbortError') {
    return { kind: ApiErrorKind.Timeout, message: 'The request timed out.' }
  }
  if (thrown instanceof TypeError) {
    return {
      kind: ApiErrorKind.Network,
      message: 'Network request failed.',
      details: thrown.message,
    }
  }
  return { kind: ApiErrorKind.Unknown, message: 'An unexpected error occurred.', details: thrown }
}

/** A single network attempt (no retry logic). */
async function attempt<T>(
  options: ApiRequestOptions<T>,
  url: string,
  targetForTrust: string,
): Promise<ApiResult<T>> {
  const controller = new AbortController()
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  const headers: Record<string, string> = { Accept: 'application/json' }
  const hasBody = options.body !== undefined
  if (hasBody) {
    headers['Content-Type'] = 'application/json'
  }
  if (options.idempotencyKey) {
    headers['Idempotency-Key'] = options.idempotencyKey
  }

  // Bearer attaches ONLY to the trusted backend (same-origin `/api` or the
  // configured backend origin). Never to a provider/guest/callback origin.
  if (isTrustedBackendTarget(targetForTrust)) {
    const token = getAccessToken()
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }
  }

  try {
    const response = await fetch(url, {
      method: options.method,
      headers,
      body: hasBody ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    })

    if (!response.ok) {
      const meta = await extractErrorMeta(response)
      return { ok: false, error: httpError(response, meta) }
    }

    let raw: unknown
    try {
      raw = await response.json()
    } catch {
      return { ok: false, error: contractError('Response body was not valid JSON.') }
    }

    try {
      return { ok: true, data: options.parse(raw) }
    } catch (guardError) {
      return {
        ok: false,
        error: contractError('Response did not match the expected contract.', guardError),
      }
    }
  } catch (thrown) {
    return { ok: false, error: failureFromThrown(thrown) }
  } finally {
    clearTimeout(timer)
  }
}

/** Should this failure be retried at all (independent of count)? */
function isRetryableError(error: ApiError): boolean {
  if (error.kind === ApiErrorKind.Timeout || error.kind === ApiErrorKind.Network) {
    return true
  }
  // Retry transient server errors only.
  return error.kind === ApiErrorKind.Http && error.status !== undefined && error.status >= 500
}

/**
 * Resolve the effective retry budget. GET defaults to one retry; mutations are
 * forced to zero unless an idempotency key opts them in. This is the hard guard
 * for "a mutation after timeout is NOT auto-retried without an idempotency
 * check" — callers cannot bypass it.
 */
function resolveRetryBudget<T>(options: ApiRequestOptions<T>): number {
  const isMutation = MUTATION_METHODS.has(options.method)
  if (isMutation) {
    if (!options.idempotencyKey) {
      return 0
    }
    return Math.max(0, options.retry ?? 0)
  }
  return Math.max(0, options.retry ?? DEFAULT_GET_RETRIES)
}

async function sleep(ms: number): Promise<void> {
  if (ms <= 0) return
  await new Promise<void>((resolve) => setTimeout(resolve, ms))
}

/**
 * Perform a request, normalize failures, and apply the retry policy. Always
 * resolves to an `ApiResult<T>` — it never throws a raw fetch error.
 */
export async function apiRequest<T>(options: ApiRequestOptions<T>): Promise<ApiResult<T>> {
  const { url, targetForTrust } = buildUrl(options.path, options.query)
  const maxRetries = resolveRetryBudget(options)

  let last: ApiResult<T> = await attempt(options, url, targetForTrust)
  let retriesLeft = maxRetries
  let backoff = DEFAULT_RETRY_BACKOFF_MS

  while (!last.ok && retriesLeft > 0 && isRetryableError(last.error)) {
    await sleep(backoff)
    backoff *= 2
    retriesLeft -= 1
    last = await attempt(options, url, targetForTrust)
  }

  return last
}

/** Thin GET helper. */
export function apiGet<T>(
  path: string,
  options: Omit<ApiRequestOptions<T>, 'path' | 'method' | 'body'>,
): Promise<ApiResult<T>> {
  return apiRequest<T>({ ...options, path, method: 'GET' })
}

/** Thin POST helper. */
export function apiPost<T>(
  path: string,
  body: unknown,
  options: Omit<ApiRequestOptions<T>, 'path' | 'method' | 'body'>,
): Promise<ApiResult<T>> {
  return apiRequest<T>({ ...options, path, method: 'POST', body })
}

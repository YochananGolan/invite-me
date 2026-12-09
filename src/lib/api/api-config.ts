import { getInviteBaseUrl } from '@/lib/inviteUrl'

/**
 * URL-separation + base-URL config for the frontend API client.
 *
 * The backend was transferred into
 * this same Next app — API routes live at `src/pages/api/*` (Pages Router),
 * same origin as the App Router frontend. So the default backend base URL is
 * same-origin: adapters call relative `/api/...` paths. The
 * `NEXT_PUBLIC_API_BASE_URL` seam exists ONLY so a separate backend origin
 * COULD be configured later; its default is empty (same-origin).
 *
 * These helpers are the single source of truth for "which origin is the
 * trusted backend?" — the bearer token is attached only to that target
 * (see api-client.ts). Provider APIs (GreenAPI/ActiveTrail/Tranzila/Meta) and
 * provider callback URLs are SERVER-ONLY and are never targeted by the client;
 * there is deliberately no helper that builds a provider URL here.
 */

/** Backend base URL. Default '' = same-origin relative `/api`. */
export function getApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_BASE_URL
  if (configured && configured.trim()) {
    return configured.replace(/\/$/, '')
  }
  return ''
}

/**
 * Guest base URL (public invite links). Separate from the backend origin on
 * purpose — guests browse the public app URL, not the API. Delegates to the
 * single existing source (`lib/inviteUrl`) so there is one guest-URL rule.
 */
export function getGuestBaseUrl(): string {
  return getInviteBaseUrl()
}

/**
 * Join the backend base URL with an endpoint path. With the default empty base
 * this yields a same-origin relative URL (e.g. `/api/auth/login`).
 */
export function resolveUrl(path: string): string {
  const base = getApiBaseUrl()
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  return base ? `${base}${normalizedPath}` : normalizedPath
}

/**
 * Is `url` the trusted backend target the bearer may be attached to?
 *
 * - A relative URL (no scheme) is same-origin → trusted.
 * - An absolute URL is trusted only when it starts with the configured
 *   `NEXT_PUBLIC_API_BASE_URL` (the one backend origin we trust).
 *
 * Any other absolute origin (a provider URL, the guest base URL, a callback
 * URL) is NOT trusted — the token must never be attached to it.
 */
export function isTrustedBackendTarget(url: string): boolean {
  const isAbsolute = /^[a-z][a-z0-9+.-]*:\/\//i.test(url)
  if (!isAbsolute) {
    // Relative path → same-origin backend.
    return true
  }
  const base = getApiBaseUrl()
  if (!base) {
    // Default base is same-origin; an absolute URL is therefore cross-origin.
    return false
  }
  return url === base || url.startsWith(`${base}/`)
}

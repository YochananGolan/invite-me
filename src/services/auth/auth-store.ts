/**
 * The single session authority (M1-06).
 *
 * ONE source of session truth = Supabase Auth, wrapped here. This module is the
 * only place that talks to the browser Supabase client's auth API; components
 * and other stores read state through `useAuth` (src/services/auth/use-auth.ts)
 * and never call Supabase directly.
 *
 * Design (grounded in the existing codebase):
 *  - module-level singleton + `useSyncExternalStore` seam, mirroring the
 *    project's `src/hooks/use-toast.ts` pattern — no new state library.
 *  - this file stays FRAMEWORK-FREE (no React import, no `'use client'`) so the
 *    synchronous token accessor `getCurrentAccessToken()` can be imported by the
 *    plain `src/lib/api/token.ts` without pulling React into the node runtime.
 *    The React hook lives in the sibling `use-auth.ts` client module.
 *  - the current access token is cached synchronously (updated by
 *    `onAuthStateChange`/`getSession`) so `token.ts` can read it without turning
 *    the whole API client async.
 *
 * Identity comes ONLY from the Supabase session user — never from a legacy
 * localStorage `user_id`/`user_email`. Logout defensively clears any stale
 * legacy keys so no second identity source can linger on the same origin.
 */
import type { Session, SupabaseClient } from '@supabase/supabase-js'

import { getBrowserSupabaseClient } from '@/lib/supabase/browser'
import { he } from '@/i18n/he'
import { toE164Israel } from '@/domain/phone'
import { authService } from './auth-service'
import { AuthStatus, type AuthState, type AuthUser } from './auth-state'

/**
 * Legacy localStorage keys the legacy `pages/_app.js` SIGNED_OUT branch cleared
 * (plus the two sign-in-only keys from the legacy AuthModal). We clear these on
 * sign-out so no stale legacy identity/wizard state survives on the origin.
 * `user_id`/`user_email` were the legacy dual-source identity — removed here.
 */
const LEGACY_KEYS: readonly string[] = [
  'user_id',
  'user_email',
  'newEventStarted',
  'selectedPlan',
  'draftEvent',
  'savedEventDetails',
  'pendingCreateEvent',
  'showRegistrationSuccess',
]

/** Result of an auth action — a safe discriminated outcome for the caller. */
export type AuthActionResult =
  { readonly ok: true } | { readonly ok: false; readonly message: string }

/**
 * Email sign-in outcome (legacy parity). Distinct from the generic
 * `AuthActionResult` because the UI must branch on the *not-registered* case to
 * show the "האימייל לא קיים" → register prompt (carrying the attempted email),
 * rather than rendering a flat error string. The backend already returns
 * `code:'user_not_found'` at HTTP 200 (src/pages/api/auth/login.js), so this is
 * a UI/store concern only — no API contract change.
 */
export type SignInEmailResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: 'not_registered'; readonly email: string }
  | { readonly ok: false; readonly reason: 'error'; readonly message: string }

/** Payload for an email sign-up (mirrors the legacy AuthModal metadata). */
export interface SignUpInput {
  readonly email: string
  readonly fullName: string
  readonly phone?: string
}

// --- Module-level singleton state (shared across every caller) -------------

const INITIAL_STATE: AuthState = {
  status: AuthStatus.Initialising,
  user: null,
  error: null,
}

let state: AuthState = INITIAL_STATE
/** Cached access token so `token.ts` can read it synchronously. */
let currentAccessToken: string | null = null
let initialised = false

const listeners = new Set<() => void>()

function emit(): void {
  for (const listener of listeners) listener()
}

function setState(next: AuthState): void {
  state = next
  emit()
}

function userFromSession(session: Session | null): AuthUser | null {
  if (!session?.user) return null
  return { id: session.user.id, email: session.user.email ?? null }
}

function applySession(session: Session | null): void {
  currentAccessToken = session?.access_token ?? null
  if (session?.user) {
    setState({ status: AuthStatus.SignedIn, user: userFromSession(session), error: null })
  } else {
    setState({ status: AuthStatus.SignedOut, user: null, error: null })
  }
}

/** Translate any thrown/returned failure into a safe message (never a token). */
function safeMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message
  if (typeof error === 'string' && error) return error
  return fallback
}

function setError(message: string): void {
  setState({ status: AuthStatus.Error, user: null, error: message })
}

// --- One-time initialisation: restore session + subscribe ------------------

/**
 * Idempotently wire the store to the browser Supabase client: restore the
 * persisted session (→ signedIn or signedOut) and subscribe to auth changes so
 * state + the cached token stay in sync. Called lazily on first subscription so
 * the module is import-safe on the server (SSR) where there is no session.
 */
function ensureInitialised(): void {
  if (initialised) return
  initialised = true

  let supabase: SupabaseClient
  try {
    supabase = getBrowserSupabaseClient()
  } catch (error) {
    // Misconfigured client: surface a safe error instead of a dead store.
    setError(safeMessage(error, 'Authentication is unavailable.'))
    return
  }

  // Keep state + token in sync for the whole session lifecycle. SIGNED_IN /
  // USER_UPDATED / TOKEN_REFRESHED carry a session (→ signedIn, no flash);
  // SIGNED_OUT clears it.
  supabase.auth.onAuthStateChange((_event, session) => {
    applySession(session)
  })

  // Restore the persisted session. Until this resolves we stay `Initialising`
  // so a future guard (M1-08) does not redirect prematurely.
  supabase.auth
    .getSession()
    .then(({ data }) => {
      applySession(data.session)
    })
    .catch((error) => {
      setError(safeMessage(error, 'Could not restore the session.'))
    })
}

// --- useSyncExternalStore seam (consumed by use-auth.ts) -------------------

export function subscribe(listener: () => void): () => void {
  ensureInitialised()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getAuthSnapshot(): AuthState {
  return state
}

/** SSR snapshot: the server has no browser session, so it is always initialising. */
export function getAuthServerSnapshot(): AuthState {
  return INITIAL_STATE
}

/**
 * The synchronous access-token accessor the API client reads via
 * `src/lib/api/token.ts`. Framework-free on purpose.
 */
export function getCurrentAccessToken(): string | null {
  return currentAccessToken
}

// --- SSR-safe legacy localStorage cleanup ----------------------------------

function clearLegacyKeys(): void {
  if (typeof window === 'undefined') return
  try {
    for (const key of LEGACY_KEYS) {
      window.localStorage.removeItem(key)
    }
  } catch {
    // Private-mode / blocked storage: nothing to clear, ignore.
  }
}

// --- Actions (all Supabase/auth calls live here) ---------------------------

/** Current site origin for email redirect URLs (SSR-safe). */
function siteOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/$/, '')
  }
  return (process.env.NEXT_PUBLIC_APP_URL ?? '').replace(/\/$/, '')
}

/**
 * Email sign-in — legacy parity (owner decision D1(a)): send a REAL magic-link
 * email, matching the legacy flow and making the "שלחנו קישור התחברות..." copy
 * truthful.
 *
 * Two phases, ONE auth authority:
 *  1. Existence lookup via `POST /api/auth/login`. The backend returns
 *     `code:'user_not_found'` at HTTP 200 for an unregistered email; we surface
 *     that as a typed `not_registered` result so the modal can offer registration
 *     (carrying the attempted email) instead of a flat error.
 *  2. For a registered email, request a magic link with
 *     `supabase.auth.signInWithOtp({ email, options:{ shouldCreateUser:false } })`.
 *     `shouldCreateUser:false` guarantees sign-in never silently creates a user
 *     (the register path owns creation). The user completes sign-in by clicking
 *     the emailed link, which lands on `/auth/callback` → session via
 *     `onAuthStateChange`.
 *
 * The legacy admin `tokenHash`/`verifyOtp` no-email path is RETIRED here (report
 * D6): it logged the user in without an email, contradicting the "we emailed you
 * a link" copy. No `localStorage` identity is written — the Supabase session is
 * the only source of truth.
 */
export async function signInWithEmail(email: string): Promise<SignInEmailResult> {
  const normalized = email.trim().toLowerCase()
  if (!normalized) {
    const message = 'הזן אימייל כדי להיכנס'
    setError(message)
    return { ok: false, reason: 'error', message }
  }

  setState({ status: AuthStatus.Authenticating, user: null, error: null })

  // Phase 1 — existence lookup (lookup-only; sends no email on its own).
  const result = await authService.login(normalized)
  if (!result.ok) {
    const message = result.error.message || 'שגיאה בהתחברות'
    setError(message)
    return { ok: false, reason: 'error', message }
  }

  if (!result.data.success) {
    // Not registered: do NOT set an error state — the modal shows the dedicated
    // "האימייל לא קיים" prompt. Return to signedOut so no error banner lingers.
    setState({ status: AuthStatus.SignedOut, user: null, error: null })
    return { ok: false, reason: 'not_registered', email: normalized }
  }

  // Phase 2 — send the real magic-link email for the registered user.
  const emailRedirectTo = `${siteOrigin()}/verify-email?type=magiclink`
  try {
    const supabase = getBrowserSupabaseClient()
    const { error } = await supabase.auth.signInWithOtp({
      email: normalized,
      options: { shouldCreateUser: false, emailRedirectTo },
    })
    if (error) {
      const message = safeMessage(error, 'שגיאה בהתחברות')
      setError(message)
      return { ok: false, reason: 'error', message }
    }
  } catch (error) {
    const message = safeMessage(error, 'שגיאה בהתחברות')
    setError(message)
    return { ok: false, reason: 'error', message }
  }

  // The magic link was emailed. The session is NOT active until the user clicks
  // it; return to signedOut so the UI shows the "check your email" notice
  // without implying an active session.
  setState({ status: AuthStatus.SignedOut, user: null, error: null })
  return { ok: true }
}

/**
 * Email sign-up (preserves the legacy AuthModal `handleSignUp` intent 1:1):
 * pre-check existence via `POST /api/auth/check-email`, then
 * `supabase.auth.signInWithOtp` with the legacy metadata + the
 * `/verify-email?type=signup` redirect; on an OTP error fall back to
 * `supabase.auth.signUp` with a generated password.
 */
export async function signUpWithEmail(input: SignUpInput): Promise<AuthActionResult> {
  const normalized = input.email.trim().toLowerCase()
  const trimmedFullName = input.fullName.trim()
  if (!normalized) {
    const message = 'הכנס כתובת אימייל'
    setError(message)
    return { ok: false, message }
  }

  setState({ status: AuthStatus.Authenticating, user: null, error: null })

  // Pre-check: block a re-registration when the email already exists. A skipped
  // check (missing server config) is non-fatal — mirror the legacy warn-and-continue.
  const check = await authService.checkEmail(normalized)
  if (check.ok && check.data.exists) {
    const message = 'האימייל כבר רשום במערכת. ניתן להמשיך לכניסה.'
    setError(message)
    return { ok: false, message }
  }

  const nameParts = trimmedFullName.split(/\s+/).filter(Boolean)
  const firstName = nameParts[0] ?? ''
  const lastName = nameParts.slice(1).join(' ')
  const metadata = {
    full_name: trimmedFullName,
    first_name: firstName,
    last_name: lastName,
    phone: input.phone ?? '',
  }
  const emailRedirectTo = `${siteOrigin()}/verify-email?type=signup`

  try {
    const supabase = getBrowserSupabaseClient()

    const otpResult = await supabase.auth.signInWithOtp({
      email: normalized,
      options: { data: metadata, emailRedirectTo, shouldCreateUser: true },
    })

    if (otpResult.error) {
      // Fallback: OTP restricted → signUp with a generated secure password.
      const generatedPassword =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? `P@ss_${crypto.randomUUID()}`
          : `P@ss_${Math.random().toString(36).slice(2)}${Date.now()}`
      const signUpResult = await supabase.auth.signUp({
        email: normalized,
        password: generatedPassword,
        options: { data: metadata, emailRedirectTo },
      })
      if (signUpResult.error) {
        const message = safeMessage(signUpResult.error, 'שגיאה בהרשמה')
        setError(message)
        return { ok: false, message }
      }
    }
  } catch (error) {
    const message = safeMessage(error, 'שגיאה בהרשמה')
    setError(message)
    return { ok: false, message }
  }

  // A verification email was sent. The session is NOT active until the user
  // confirms; return to signedOut so the UI can show the "check your email"
  // notice without implying an active session.
  setState({ status: AuthStatus.SignedOut, user: null, error: null })
  return { ok: true }
}

/**
 * Google OAuth sign-in. Starts Supabase's PKCE authorization-code flow on the
 * BROWSER client (which stores the PKCE code-verifier cookie automatically);
 * the user is redirected to Google and then back to our server callback
 * (`/auth/callback`), which exchanges the `code` for a session. On success
 * Supabase navigates the browser away, so there is nothing further to do here;
 * the restored session later drives state via `onAuthStateChange`. We do NOT
 * write any localStorage identity — the Supabase session stays the only source.
 */
export async function signInWithGoogle(next = '/dashboard'): Promise<AuthActionResult> {
  setState({ status: AuthStatus.Authenticating, user: null, error: null })

  try {
    const supabase = getBrowserSupabaseClient()
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${siteOrigin()}/auth/callback?next=${encodeURIComponent(next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard')}`,
      },
    })
    if (error) {
      const message = safeMessage(error, he.auth.screens.googleError)
      setError(message)
      return { ok: false, message }
    }
  } catch (error) {
    const message = safeMessage(error, he.auth.screens.googleError)
    setError(message)
    return { ok: false, message }
  }

  // Success: the browser is navigating to Google. The callback finalizes the
  // session, and `onAuthStateChange` then settles state to signedIn.
  return { ok: true }
}

/**
 * Facebook OAuth sign-in. Mirrors `signInWithGoogle` exactly — starts
 * Supabase's PKCE authorization-code flow on the BROWSER client (which stores
 * the PKCE code-verifier cookie automatically); the user is redirected to
 * Facebook and then back to our provider-agnostic server callback
 * (`/auth/callback`), which exchanges the `code` for a session. On success
 * Supabase navigates the browser away, so there is nothing further to do here;
 * the restored session later drives state via `onAuthStateChange`. We do NOT
 * write any localStorage identity — the Supabase session stays the only source.
 */
export async function signInWithFacebook(): Promise<AuthActionResult> {
  setState({ status: AuthStatus.Authenticating, user: null, error: null })

  try {
    const supabase = getBrowserSupabaseClient()
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'facebook',
      options: { redirectTo: `${siteOrigin()}/auth/callback?next=/dashboard` },
    })
    if (error) {
      const message = safeMessage(error, he.auth.screens.facebookError)
      setError(message)
      return { ok: false, message }
    }
  } catch (error) {
    const message = safeMessage(error, he.auth.screens.facebookError)
    setError(message)
    return { ok: false, message }
  }

  // Success: the browser is navigating to Facebook. The callback finalizes the
  // session, and `onAuthStateChange` then settles state to signedIn.
  return { ok: true }
}

/** Split a full name into the first/last parts the metadata stores (as email does). */
function splitFullName(fullName: string): {
  full_name: string
  first_name: string
  last_name: string
} {
  const trimmed = fullName.trim()
  const parts = trimmed.split(/\s+/).filter(Boolean)
  return {
    full_name: trimmed,
    first_name: parts[0] ?? '',
    last_name: parts.slice(1).join(' '),
  }
}

/**
 * Send an SMS one-time code (REAL Supabase phone auth, M1-07). Mirrors the email
 * flow: the identifier is normalized (to E.164 for Israel) and, for a REGISTER,
 * the captured name is written into user metadata via `options.data` exactly as
 * `signUpWithEmail` does (full_name/first_name/last_name) — Supabase attaches
 * metadata at code-send time when the user is created.
 *
 * `shouldCreateUser` is true for register (create the account) and false for
 * sign-in (never silently create). The SMS is sent by the provider configured
 * in the Supabase dashboard (Auth → Providers → Phone); without a provider this
 * returns a safe error. No session exists yet — `verifyPhoneOtp` completes it.
 */
export async function sendPhoneOtp(
  phone: string,
  options?: { fullName?: string; isRegister?: boolean },
): Promise<AuthActionResult> {
  const e164 = toE164Israel(phone)
  if (!e164 || e164.length < 8) {
    const message = he.auth.screens.validation.phoneInvalid
    setError(message)
    return { ok: false, message }
  }

  setState({ status: AuthStatus.Authenticating, user: null, error: null })

  const isRegister = options?.isRegister ?? false
  const data = isRegister && options?.fullName ? splitFullName(options.fullName) : undefined

  try {
    const supabase = getBrowserSupabaseClient()
    const { error } = await supabase.auth.signInWithOtp({
      phone: e164,
      options: {
        shouldCreateUser: isRegister,
        ...(data ? { data } : {}),
      },
    })
    if (error) {
      // Always surface our Hebrew copy, never Supabase's raw English.
      setError(he.auth.screens.phoneSendError)
      return { ok: false, message: he.auth.screens.phoneSendError }
    }
  } catch {
    setError(he.auth.screens.phoneSendError)
    return { ok: false, message: he.auth.screens.phoneSendError }
  }

  // Code sent; the UI advances to the OTP step. State stays Authenticating
  // (no session yet) — `verifyPhoneOtp` settles it, or the modal resets on cancel.
  return { ok: true }
}

/**
 * Verify the SMS one-time code (REAL Supabase phone auth, M1-07). On success
 * Supabase establishes the session and `onAuthStateChange(SIGNED_IN)` drives
 * state to signedIn (same authority as every other sign-in here).
 */
export async function verifyPhoneOtp(phone: string, code: string): Promise<AuthActionResult> {
  const e164 = toE164Israel(phone)

  try {
    const supabase = getBrowserSupabaseClient()
    const { error } = await supabase.auth.verifyOtp({
      phone: e164,
      token: code.trim(),
      type: 'sms',
    })
    if (error) {
      // Always surface our Hebrew, user-friendly copy — never Supabase's raw
      // English (e.g. "Token has expired or is invalid").
      setError(he.auth.screens.phoneVerifyError)
      return { ok: false, message: he.auth.screens.phoneVerifyError }
    }
  } catch {
    setError(he.auth.screens.phoneVerifyError)
    return { ok: false, message: he.auth.screens.phoneVerifyError }
  }

  // Success: `onAuthStateChange(SIGNED_IN)` settles state to signedIn.
  return { ok: true }
}

/**
 * Attach the captured full name to the just-created phone user (REGISTER only).
 * Phone register collects the name AFTER OTP verification (the Figma flow), so
 * the metadata written here mirrors the email register's `full_name`/
 * `first_name`/`last_name` — the "like email" behaviour — via `updateUser`
 * once the verified session exists.
 */
export async function completePhoneProfile(fullName: string): Promise<AuthActionResult> {
  const trimmed = fullName.trim()
  if (!trimmed) {
    const message = he.auth.screens.validation.nameRequired
    setError(message)
    return { ok: false, message }
  }

  try {
    const supabase = getBrowserSupabaseClient()
    const { error } = await supabase.auth.updateUser({ data: splitFullName(trimmed) })
    if (error) {
      // Our Hebrew copy, never Supabase's raw English.
      setError(he.auth.screens.profileSaveError)
      return { ok: false, message: he.auth.screens.profileSaveError }
    }
  } catch {
    setError(he.auth.screens.profileSaveError)
    return { ok: false, message: he.auth.screens.profileSaveError }
  }

  return { ok: true }
}

/**
 * Password reset — delegates to the preserved `POST /api/auth/reset-password`
 * contract. Does not change session state (the user is emailed a link).
 */
export async function requestPasswordReset(
  email: string,
  redirectTo?: string,
): Promise<AuthActionResult> {
  const normalized = email.trim().toLowerCase()
  if (!normalized) {
    const message = 'הכנס כתובת אימייל'
    return { ok: false, message }
  }
  const result = await authService.resetPassword(normalized, redirectTo)
  if (!result.ok) {
    return { ok: false, message: result.error.message || 'שגיאה בשליחת איפוס סיסמה' }
  }
  return { ok: true }
}

/**
 * Secure logout: sign out of Supabase, clear the cached token and any stale
 * legacy localStorage keys, and settle on `signedOut`. `onAuthStateChange`
 * also fires `SIGNED_OUT`, but we set state eagerly so logout is deterministic
 * even if the listener is slow.
 */
export async function signOut(): Promise<AuthActionResult> {
  try {
    const supabase = getBrowserSupabaseClient()
    const { error } = await supabase.auth.signOut()
    if (error) {
      const message = safeMessage(error, 'שגיאה בהתנתקות')
      setError(message)
      return { ok: false, message }
    }
  } catch (error) {
    const message = safeMessage(error, 'שגיאה בהתנתקות')
    setError(message)
    return { ok: false, message }
  }

  currentAccessToken = null
  clearLegacyKeys()
  setState({ status: AuthStatus.SignedOut, user: null, error: null })
  return { ok: true }
}

/** Attach a phone to the current account without starting a different login/session. */
export async function requestImportPhoneOtp(phone: string): Promise<AuthActionResult> {
  const normalized = toE164Israel(phone)
  if (!/^\+9725\d{8}$/.test(normalized))
    return { ok: false, message: he.auth.screens.validation.phoneInvalid }
  try {
    const { error } = await getBrowserSupabaseClient().auth.updateUser({ phone: normalized })
    return error ? { ok: false, message: he.auth.screens.phoneSendError } : { ok: true }
  } catch {
    return { ok: false, message: he.auth.screens.phoneSendError }
  }
}

export async function confirmImportPhoneOtp(
  phone: string,
  code: string,
): Promise<AuthActionResult> {
  const normalized = toE164Israel(phone)
  if (!/^\+9725\d{8}$/.test(normalized) || !/^\d{6}$/.test(code))
    return { ok: false, message: he.auth.screens.phoneVerifyError }
  try {
    const { data, error } = await getBrowserSupabaseClient().auth.verifyOtp({
      phone: normalized,
      token: code,
      type: 'phone_change',
    })
    return !error &&
      data.user?.phone_confirmed_at &&
      data.user.phone?.replace(/^\+/, '') === normalized.slice(1)
      ? { ok: true }
      : { ok: false, message: he.auth.screens.phoneVerifyError }
  } catch {
    return { ok: false, message: he.auth.screens.phoneVerifyError }
  }
}

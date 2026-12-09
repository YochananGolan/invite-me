# Legacy authentication map

> Source: `YochananGolan/invite-me` current `main`.  
> This documents observed behavior only. It is not yet the target architecture for the new app.

## 1. Current auth foundation

Provider:

- Supabase Auth

Browser client:

- `lib/supabaseClient.js`

Configuration:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

Client options:

- `persistSession: true`
- `autoRefreshToken: true`
- `detectSessionInUrl: true`
- localStorage-backed auth storage
- storage key `sb-auth`

## 2. Registration flow

Implemented in:

- `components/AuthModal.js`

Observed flow:

1. User enters:
   - full name
   - email
   - phone
2. Frontend calls `POST /api/auth/check-email`.
3. If email exists, registration is blocked and login is offered.
4. Otherwise frontend calls:
   - `supabase.auth.signInWithOtp({ email, shouldCreateUser: true })`
5. User metadata is sent with the auth request:
   - `full_name`
   - `first_name`
   - `last_name`
   - `phone`
6. Email redirect goes to:
   - `/verify-email?type=signup`
7. If `signInWithOtp` fails, code falls back to `supabase.auth.signUp` with a generated password.

Observed UX:

- user is told to confirm via email.

## 3. Login flow

Implemented across:

- `components/AuthModal.js`
- `/api/auth/login`

Observed flow:

1. User enters email.
2. Frontend calls `POST /api/auth/login`.
3. Server checks whether the user exists.
4. With service-role access, server attempts Supabase Admin `generateLink(type: magiclink)`.
5. Server returns `tokenHash`.
6. Frontend calls:
   - `supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'magiclink' })`
7. Frontend also stores:
   - `user_id`
   - `user_email`
     in localStorage.
8. Frontend dispatches a custom `authSessionUpdated` event.

Important:

- The application therefore has two layers of session state:
  1. Supabase Auth session
  2. custom localStorage `user_id/user_email` session representation

## 4. Global session synchronization

Implemented in:

- `pages/_app.js`

On startup:

- checks Supabase session
- syncs Supabase user to localStorage
- otherwise falls back to localStorage

Listeners:

- `supabase.auth.onAuthStateChange`
- browser `storage`
- custom `authSessionUpdated`
- Next.js route change

On sign out, it clears:

- `user_id`
- `user_email`
- event/wizard localStorage keys

## 5. Route guard

### Legacy (observed)

Implemented in:

- `pages/_app.js`

Public paths observed:

- `/`
- `/terms`
- `/verify-email`
- guest invitation route `/[eventId]/[guestId]`

Other routes redirect to `/` when no session is present.

### New app (M1-08) — server-side guard, 1:1 behavior

The legacy client-side `pages/_app.js` guard is rebuilt server-side in the App
Router. We rewrite the UI, not the UX: the public/protected decision and the
redirect behavior match legacy exactly; only the session SOURCE (Supabase
session via `cookies()`, not localStorage) and the guard LOCATION (server-side
route-group layout, not a client effect) change.

- Decision table (single source, no magic strings): `src/lib/routing/public-paths.ts`
  (`PUBLIC_PATHS` + `isPublicPath()`), consumed by `src/lib/routing/resolve-guard.ts`.
- Public set: `/`, `/terms`, `/verify-email` (legacy) + the guest RSVP route
  `/[eventId]/[guestId]` (public, server-reachable with no session) + owner
  overrides `/contact`, `/prices`, `/blog`, `/management-tools` (marketing SEO).
- Guarded group: `src/app/(protected)/layout.tsx` (async Server Component) reads
  `getServerAuthState()` (`src/lib/routing/server-auth-state.ts`) and, with NO
  valid Supabase session, `redirect('/')` — ALWAYS `/`, with NO
  `?redirect=`/`returnTo`/destination capture (1:1 with legacy
  `router.replace('/')`). The dev `style-guide` and `(auth-preview)` stay
  UNGUARDED.
- Session persistence (SSR cookie task — supersedes the earlier "documented seam
  / OUT of scope" note): the session is now COOKIE-backed via `@supabase/ssr`.
  `src/lib/supabase/browser.ts` uses `createBrowserClient`, which writes the
  session to the `sb-<project-ref>-auth-token(.N)` cookie that the server guard
  reads through `next/headers` `cookies()`. So the server cookie read is now
  authoritative for real organizer sessions — sign-in sets the cookie and the
  guard allows protected routes; sign-out clears it and the guard redirects.

### SSR session integration — division of responsibility

- `src/proxy.ts` (Next 16 `proxy` convention, the renamed successor to
  `middleware`) — session REFRESH only. On navigation it builds a per-request
  `createServerClient` over the request/response cookie jar, calls a single
  `supabase.auth.getClaims()` to trigger lazy token refresh, and writes rotated
  cookies back to the response. It does NOT make the allow/deny decision.
- `src/app/(protected)/layout.tsx` + `src/lib/routing/*` — the SOLE route gate.
  The layout reads `getServerAuthState()` and `redirect('/')` when there is no
  session cookie. The decision table (`isPublicPath` + `resolveGuard`) is
  unchanged and remains the single source of the public/protected decision.
- `src/lib/supabase/server.ts` `createServerComponentClient()` — the App-Router
  session reader for Server Components (anon key, cookie-bound). Separate from
  `createServiceRoleClient()` (service-role, Pages-Router data handlers).

### Honesty ledger (what is proven automatically vs manually)

- Proven AUTOMATICALLY (mocked/stubbed, no real auth server):
  - `server-auth-state.test.ts` — `getServerAuthState()` reads a cookie session
    from a mocked `next/headers` store; a valid `sb-<ref>-auth-token` cookie →
    `{ isAuthenticated: true }`, empty store → `{ isAuthenticated: false }`.
  - the same file — the cookie → guard linkage: valid cookie →
    `resolveGuard('/dashboard', true)` = `allow`; no cookie → `redirect '/'`.
  - `auth-store.test.ts` / `use-auth.test.tsx` — the M1-06 single-authority state
    machine (`initialising|signedOut|authenticating|signedIn|error`) and the
    sign-in/sign-out/no-localStorage-identity contracts are unchanged.
- Proven MANUALLY (owner step — do NOT fake): a full live magic-link round-trip
  against a real Supabase project (email → `verifyOtp` → `sb-*-auth-token` cookie
  set in the browser → navigate to a protected route → it renders instead of
  redirecting; then sign-out → the route redirects to `/`). The Playwright suite
  stays on the unauthenticated half. "A real logged-in session cookie now reaches
  the server guard" is true IN PRINCIPLE — the browser client writes the cookie
  and the guard reads it (both unit-proven) — but the end-to-end browser cookie
  write + protected-page render must be confirmed once by the owner against live
  Supabase.

### Login entry wiring (documented seam, not built in M1-08)

The landing login button (`src/components/landing/landing-header.tsx`,
`he.header.login` = `התחברות`) is a non-navigating placeholder. Wiring it to open
the existing `AuthModal` would make `LandingHeader` a client component and mount
the real (M1-07) auth-screen surfaces + auth flow, touching pixel-perfect
landing/auth visuals — outside the M1-08 route-guard boundary. It is left as a
documented seam on purpose; the auth visuals must not change under M1-08.

## 6. Reset password

Server endpoint:

- `POST /api/auth/reset-password`

Uses:

- Supabase service role
- `supabaseAdmin.auth.resetPasswordForEmail`

Redirect:

- `/reset-password`

Note:

- The inspected route list did not show a top-level `pages/reset-password.js`; verify whether this is intentionally handled elsewhere before relying on this flow.

## 7. Auth used by protected APIs

Some important server endpoints do not trust the custom localStorage session.

Example:

- WhatsApp event/group operations require an actual Supabase bearer token.

Pattern:

1. frontend sends `Authorization: Bearer <access token>`
2. API creates an anon Supabase client with bearer header
3. API calls `auth.getUser(token)`
4. API validates event ownership via `events.user_id`
5. privileged work uses service-role Supabase

This pattern is substantially stronger than trusting `user_id` from localStorage.

## 8. Gaps versus new project contract

The new project scope requires:

- Google login
- Facebook login
- phone OTP

From the inspected legacy code, these flows are **not established**.

What was observed:

- email OTP/magic-link registration
- email-based login helper
- email verification
- password reset

Therefore:

- Google OAuth must be designed/verified
- Facebook OAuth must be designed/verified
- phone OTP must be designed/verified

Do not create implementation assumptions that these already exist.

## 9. Risks in the current auth design

### Dual source of truth

Supabase Auth and custom localStorage session values coexist.

Risk:

- localStorage may indicate a user while no valid Supabase access token exists.

The legacy code itself partly compensates by trying Supabase first and only falling back to localStorage in some places.

### Admin-generated magic link token

`/api/auth/login` uses service-role Admin functionality to generate a magic-link token hash and returns it to the browser for `verifyOtp`.

This is unusual enough that the new architecture should review whether it should be preserved.

### Inconsistent user identity fallback

Legacy code contains fallbacks where user identity can be represented by normalized email when a canonical Supabase user id is unavailable.

The new frontend should not reproduce this implicitly.

## 10. Target-architecture questions

Before implementation:

- [ ] Should authentication remain fully Supabase Auth?
- [ ] Should localStorage `user_id/user_email` compatibility be retained at all?
- [ ] Which existing backend rows use UUID user ids versus historical email ids?
- [ ] How should Google/Facebook accounts map to existing user/event records?
- [ ] What exact phone-OTP UX is required by Figma?
- [ ] Is email auth still required in addition to Google/Facebook/phone OTP?
- [ ] Which routes must be public?
- [ ] Should the new frontend use middleware/server guards or client route guards?

No target decision is recorded yet.

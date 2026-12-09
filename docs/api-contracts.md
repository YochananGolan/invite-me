# Meet-M — frontend API contracts

> Scope: the typed request/response/error contracts the new frontend uses, plus
> the shared API client policy (base URL, bearer, timeout/retry, URL
> separation). This is a **contract** document — not an implementation dump.
>
> See `docs/api-map.md` for the transferred routes and `docs/data-model.md`
> for events and invitations. Where the task summary and the transferred code
> disagree, the **code wins** — see "Discrepancies" below.

## Architectural fact (do not relitigate)

The legacy backend was transferred **into this same Next app**. API routes live
at `src/pages/api/*` (Pages Router), the same origin as the App Router
frontend. So frontend adapters call **same-origin relative paths** (`/api/...`)
by default — not an external backend origin. The `NEXT_PUBLIC_API_BASE_URL` seam
exists only so a separate backend origin **could** be configured later; its
default is empty = same-origin.

The frontend **never** calls a provider API (GreenAPI / ActiveTrail / Tranzila /
Meta) directly. It only ever calls its own `/api/*` routes, which hold the
provider secrets server-side.

## Layering

```
components → stores → services (feature adapters) → api client → backend /api/*
```

M1-04 builds the **api client** (`src/lib/api/`), the **typed contracts**, and
the **feature adapters** (`src/services/<feature>/`). No store, no component, no
Supabase, and no business logic live in the adapters. Request/response model
files are named `*-request.ts` / `*-response.ts`.

---

## 1. The discriminated error (`ApiError`)

Every failure the client can produce is normalized into one machine-
distinguishable shape (`src/lib/api/api-error.ts`). Raw fetch errors and non-2xx
responses never reach a component unmapped. Adapters return an
`ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiError }` — they
do not throw.

```ts
interface ApiError {
  kind: 'network' | 'timeout' | 'http' | 'contract' | 'auth' | 'unknown'
  message: string // human-facing, safe (never a token/secret)
  status?: number // present for 'http' | 'auth'
  code?: string // machine code from the body (e.g. 'user_not_found')
  details?: unknown // raw payload for logging — never rendered raw to users
}
```

| `kind`     | When                                                                |
| ---------- | ------------------------------------------------------------------- |
| `network`  | fetch rejected before an HTTP response (offline, DNS, CORS reject). |
| `timeout`  | aborted by the client timeout (AbortController).                    |
| `http`     | HTTP response with a non-2xx status (not 401/403).                  |
| `auth`     | 401 or 403 — surfaced distinctly from generic `http` for auth UX.   |
| `contract` | 2xx but body is missing / not JSON / failed the per-endpoint guard. |
| `unknown`  | anything not classifiable above.                                    |

Mapping rules:

- fetch throws `AbortError` → `timeout`.
- fetch throws any other error (TypeError, etc.) → `network`.
- `!response.ok`: `401|403` → `auth`; other non-2xx → `http`. `status` is set;
  `code` is taken from the body `code`/`error` field when the body is JSON.
- 2xx but body is not valid JSON, or the per-endpoint `parse` guard throws →
  `contract`.
- otherwise → `unknown`.

Acceptance (#4): "contract errors are machine-distinguishable and shown to the
user" → callers branch on `error.kind` and render a safe, localized message.

---

## 2. Client policy

### Base URL

- Default: same-origin. `getApiBaseUrl()` returns `''`, so `resolveUrl('/api/x')`
  yields the relative `/api/x`.
- Override: `NEXT_PUBLIC_API_BASE_URL` (names-only in `.env.example`). When set,
  it is the one trusted backend origin.

### Bearer attachment

- The token comes from a single accessor `getAccessToken()`
  (`src/lib/api/token.ts`), stubbed to return `null` today. **Real session
  wiring is M1-06** — not implemented here.
- The bearer is attached **only** when the resolved target is the trusted
  backend (same-origin, or an absolute URL under `NEXT_PUBLIC_API_BASE_URL`).
  It is **never** attached to any other origin (a provider URL, the guest base
  URL, a callback URL).
- This is centralized in the client; no adapter or component hand-rolls an
  `Authorization` header.

Acceptance (#4): "access token is sent only to the trusted backend" → enforced
by `isTrustedBackendTarget` and asserted by tests (present same-origin, absent
cross-origin).

### Timeout + retry

- Default per-request timeout: **15000 ms** (overridable per call) via
  `AbortController`.
- **GET** may auto-retry on `timeout` / `network` / 5xx — bounded (default 1
  retry, exponential backoff), configurable per call.
- **Mutations** (POST/PUT/PATCH/DELETE) are **never auto-retried** after any
  failure unless the caller opts in with an `idempotencyKey`. A mutation without
  one has its retry budget hard-forced to 0 by the client — callers cannot
  bypass it. When provided, the key is also sent as the `Idempotency-Key`
  header so the backend can dedupe.

Acceptance (#4): "a mutation after a timeout is NOT auto-retried without an
idempotency/result check" → enforced in `resolveRetryBudget`, asserted by tests
(POST request count stays 1; GET retries).

### URL separation

Four distinct URL roles are kept apart on purpose:

| Role                   | Source                                           | Bearer? |
| ---------------------- | ------------------------------------------------ | ------- |
| Backend origin         | `NEXT_PUBLIC_API_BASE_URL` (default same-origin) | yes     |
| Guest base URL         | `NEXT_PUBLIC_APP_URL` via `lib/inviteUrl`        | no      |
| Provider APIs          | server-only — never targeted by the client       | n/a     |
| Provider callback URLs | server-only (Tranzila notify/success/failure)    | n/a     |

There is deliberately no client helper that builds a provider or callback URL.

---

## 3. Endpoint contracts

All paths are same-origin relative unless a separate backend origin is
configured. Request/response shapes mirror the transferred routes exactly.

### Auth

| Method | Path                       | Request                  | Success response                                                                                                                           |
| ------ | -------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| POST   | `/api/auth/check-email`    | `{ email }`              | `{ exists, user? }` \| `{ exists: false, skipped: true, error? }`                                                                          |
| POST   | `/api/auth/login`          | `{ email }`              | `{ success: true, exists: true, user{id,email}, tokenHash\|null }` \| `{ success: false, exists: false, code: 'user_not_found', message }` |
| POST   | `/api/auth/reset-password` | `{ email, redirectTo? }` | `{ data }`                                                                                                                                 |

Adapter: `authService.checkEmail(email)`, `authService.login(email)`,
`authService.resetPassword(email, redirectTo?)`.

### Guests / RSVP (public — no bearer required)

| Method | Path                              | Request                                                                                                         | Success response                                             |
| ------ | --------------------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| GET    | `/api/guest-rsvp?eventId&guestId` | query `{ eventId, guestId }`                                                                                    | `{ guest, eventDetails, invitationUrl, invitationPreview? }` |
| POST   | `/api/guest-rsvp`                 | `{ eventId, guestId, status, adults?, children?, veg_*, vegan_*, glatt_*, celiac_*, allergy_*, allergy_note? }` | `{ success: true, data: { id, status } }`                    |

- `status` on submit must be `approved` or `rejected` (`RsvpSubmitStatus`).
  `pending` is a read-only stored value.
- GET errors: `404 { error: 'Guest not found' }`, else `500 { error }`.
- GET returns an explicit guest-facing projection, not the full database rows;
  editor documents, owner identity, payment state and group metadata are excluded.
- Responses use `Cache-Control: private, no-store, max-age=0`. POST count fields
  must be integers 0–99; approved responses require at least one attendee and
  special-meal totals within headcount. Rejected responses clear counts/preferences.
  Allergy notes are limited to 2,000 characters.
- Public UI and manual acceptance details: [M3 guests and RSVP](m3-guests-rsvp.md).
- `invitationPreview` is a **future/compat** nullable block (see §4).

Adapter: `guestService.getRsvp({ eventId, guestId })`,
`guestService.submitRsvp(payload)`.

### Messaging (bearer; same-origin only)

| Method | Path                                       | Request                              | Success response (key fields)                                                             |
| ------ | ------------------------------------------ | ------------------------------------ | ----------------------------------------------------------------------------------------- |
| POST   | `/api/send-sms`                            | `{ guests[], message, eventId? }`    | `{ success, sent, failed, skippedDuplicates, results, errors, updatedMessagesSentCount }` |
| POST   | `/api/whatsapp/send-event-invite`          | `{ eventId, guestId?, guestIds? }`   | `{ queued, sent, failed[], results?, total?, updatedMessagesSentCount? }`                 |
| POST   | `/api/greenapi/create-event-group`         | `{ eventId, groupName?, guestIds? }` | `{ created, reused, groupId, groupName, groupInviteLink, added, failed[], skipped, ... }` |
| GET    | `/api/greenapi/event-group-status?eventId` | query `{ eventId }`                  | `{ hasGroup, recovered, groupId?, groupName?, groupInviteLink?, expectedName?, reason? }` |

Adapter: `messagingService.sendSms`, `.sendWhatsAppEventInvite`,
`.createEventGroup`, `.getEventGroupStatus`.

Guest contact import (#72) uses `manageWhatsAppImport` over POST `/api/greenapi/guest-import` with bearer auth and `{ eventId, action: 'connect' | 'status' | 'disconnect' }`. Returns `{ activeSessions }`, plus `{ connectUrl, expiresInSeconds: 600 }` for connect. The adapter validates the wa.me destination, and mutations are not retried. See `.env.example` for the enable flags and webhook configuration. This flow does not send invitations or increment message quotas.

> `send-sms` requires a bearer + (with `eventId`) event ownership **before any
> send** — see discrepancy #1. The frontend never calls ActiveTrail/GreenAPI/
> Meta directly.

### Payment

| Method | Path                      | Request      | Success response                                     |
| ------ | ------------------------- | ------------ | ---------------------------------------------------- |
| POST   | `/api/tranzila/handshake` | `{ amount }` | `{ success: true, thtk, token, amount, sum, mock? }` |

- `token` is an alias of `thtk`; `sum` is the string form of `amount`.
- Validation failure: `400 { error: 'Invalid amount' }`. Upstream failure:
  `400 { success: false, error, message, details }`.
- Adapter: `paymentService.createHandshake(amount)`.
- The server-side `notify` / `success` / `failure` callbacks are **not** modeled
  — the frontend never invokes them (deferred/server-only).

### Events / invitations — FUTURE contract (M2/M3), not implemented here

Typed in `src/services/events/*` so later milestones have the agreed shape; **no
adapter method calls these**, and no persistence is implemented in M1-04.

- `EventRecord` — read shape of an `events` row (from `docs/data-model.md`),
  including the **future nullable** `invitation_document` and
  `invitation_preview_path` fields. The events read endpoint is wired with
  repositories in **M1-05**.
- `SaveInvitationRequest` / `SaveInvitationResponse` — the explicit Save
  contract:

  ```
  PUT /api/events/{eventId}/invitation
  { document, expectedUpdatedAt } → { eventId, document, preview, updatedAt }
  ```

  `expectedUpdatedAt` is a stale-write guard (409 on mismatch). Machine-
  distinguishable error codes for this future route: `400 invalid_document`,
  `401 unauthenticated`, `403 event_access_denied`, `404 event_not_found`,
  `409 stale_document`, `413 document_or_asset_too_large`,
  `422 unsupported_schema_version`, `500 save_failed`.

---

## 4. Future / compat fields

- `GetGuestRsvpResponse.invitationPreview` — nullable preview block
  (`{ url, width, height, mimeType }`) the public RSVP GET will gain so the guest
  page can render a ready image without the editor engine. **Not emitted by the
  route today**; typed as optional. The editor JSON (`invitation_document`) is
  never included in the public RSVP response.
- `EventRecord.invitation_document` / `invitation_preview_path` — additive
  nullable columns proposed in the persistence contract. Old events keep `null`.

These are documented so M2/M3 can implement the agreed shape; they add **no**
product scope and no persistence here.

---

## 5. Deferred endpoints (need credentials / out of M1-04 scope)

- Provider routes that require real provider credentials to exercise end-to-end
  (ActiveTrail, GreenAPI, Meta, Tranzila). Contracts are modeled; real
  acceptance is a separate backend/provider task — mocks (MSW) do not prove it.
- Tranzila `notify` / `success` / `failure` — server-to-server, not frontend-
  invoked.
- `src/pages/api/greenapi/send-event-invite.js` — a duplicate of
  `whatsapp/send-event-invite`; only the `whatsapp/*` path is modeled (no second
  adapter method) to avoid two shapes for one capability.

---

## 6. Discrepancies vs the task summary (code wins)

1. **`send-sms` is NOT unauthenticated.** The transferred route requires a
   bearer and (with `eventId`) event ownership before any send. Modeled as a
   bearer mutation.
2. **Two WhatsApp "send-event-invite" routes exist** (`whatsapp/*` and
   `greenapi/*`). Only `whatsapp/send-event-invite` is modeled; the `greenapi`
   duplicate is noted as deferred.
3. **`send-sms` success is richer** than the prose map:
   `{ success, sent, failed, skippedDuplicates, results, errors, updatedMessagesSentCount }`.
4. **`login` / `check-email` return union shapes** (`user_not_found` failure;
   `skipped` miss) beyond the summary; both are modeled.
5. **`guest-rsvp` GET** returns `{ guest, eventDetails, invitationUrl }` (not a
   flat guest); POST returns `{ success, data: { id, status } }`.
6. **`tranzila/handshake` success** returns
   `{ success, thtk, token, amount, sum, mock? }`.

---

## 7. Verification

Tests use Vitest +
MSW with `onUnhandledRequest: 'error'` — no real network, provider, or Supabase
calls.

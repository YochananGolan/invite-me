# Legacy API map — invite-me

> Source: `YochananGolan/invite-me` current `main` branch  
> Purpose: document existing server/API behavior that the new frontend may need to preserve or call.  
> Status: initial deep audit; update as more legacy code is inspected.

## 1. Auth APIs

### POST `/api/auth/check-email`

Purpose:

- Check whether an email is already known to the system.

Behavior observed:

- Requires `email`.
- Prefers Supabase service-role access.
- Tries Supabase Admin `getUserByEmail`.
- Falls back to RPC `email_exists`.
- Falls back to public `users` table lookup.
- If service-role is unavailable, may use anon Supabase access.
- Can return `{ exists: false, skipped: true }` when configuration is missing.

Important:

- This endpoint is part of the current registration UX, not a general authentication standard.

### POST `/api/auth/login`

Purpose:

- Email-based login helper.

Request:

- `email`

Behavior:

- Checks whether the user exists.
- With service role, may generate a Supabase magic-link token hash using Admin `generateLink`.
- Frontend later verifies the token hash with `supabase.auth.verifyOtp(... type: 'magiclink')`.
- If no service role exists, it falls back to the `email_exists` RPC and returns no token hash.

Response shape includes:

- `success`
- `exists`
- `user { id, email }`
- `tokenHash`

### POST `/api/auth/reset-password`

Purpose:

- Trigger Supabase reset-password email.

Request:

- `email`
- optional `redirectTo`

Requires:

- Supabase URL
- `SUPABASE_SERVICE_ROLE_KEY`

Redirect target defaults to:

- supplied `redirectTo`
- or `NEXT_PUBLIC_APP_URL`
- or request origin

## 2. Guest RSVP API

### GET `/api/guest-rsvp?eventId=...&guestId=...`

Public endpoint.

Purpose:

- Load guest RSVP data without an authenticated session.

Server helper:

- `lib/fetchGuestRsvp.js`

Loads:

- guest from `invited_guests`
- `invitation_path` and `event_details` from `events`

Invitation resolution:

1. absolute `invitation_path` URL
2. Supabase Storage bucket `invites`
3. fallback `event_details.template_src`

### POST `/api/guest-rsvp`

Public endpoint.

Required:

- `eventId`
- `guestId`
- `status` = `approved` or `rejected`

Writes RSVP fields on `invited_guests`:

- `status`
- `adults`
- `children`
- `veg_adults`, `veg_children`
- `vegan_adults`, `vegan_children`
- `glatt_adults`, `glatt_children`
- `celiac_adults`, `celiac_children`
- `allergy_adults`, `allergy_children`
- `allergy_note`
- `notes` (optional guest comment, maximum 2000 characters; supplied empty string clears it, omission preserves it; requires migration `20261117111706_guest_rsvp_notes.sql` before deployment)

Security note:

- The code prefers service-role access and falls back to the anon key.
- The endpoint sets `Access-Control-Allow-Origin: *`.

## 3. SMS

### POST `/api/send-sms`

Provider:

- ActiveTrail

Shared helper:

- `lib/activeTrailSms.js`

Request:

- `guests[]`
- `message`
- optional `eventId`

Behavior:

- normalizes Israeli phone numbers
- deduplicates by normalized phone
- personalizes:
  - `{firstName}`
  - `{lastName}`
  - `{fullName}`
  - `{inviteLink}`
- sends one ActiveTrail OperationalMessage per guest
- if an `eventId` is supplied:
  - marks successfully sent guest rows with `invitation_channel = 'sms'`
  - increments `events.messages_sent_count`

Counter increment:

1. preferred DB RPC `increment_event_messages_sent`
2. optimistic-locking fallback
3. last-resort force update

Environment:

- `ACTIVETRAIL_API_KEY`

## 4. WhatsApp individual invitations

Owner change, 2026-11-25: initial invitations and dashboard resends attach the
saved rendered invitation (`events.invitation_path`) as an image. Green API uses
[`sendFileByUrl`](https://green-api.com/en/docs/api/sending/SendFileByUrl/), Meta
uses an image message with a public link. The existing personalized text is the
caption; captions over 1024 characters are shortened while retaining the full
RSVP link. A guest still consumes one send, not separate image/text sends. A
missing saved image retains text-only compatibility. An image-send error or
timeout never triggers an additional text send. Bot replies and reminder
messages keep their existing text behavior. No additional env variables or
schema migration is required.

Client follow-up: WhatsApp invitations omit automatically generated date/time
lines, both inside the event-type template and in the repeated summary below
it. The greeting, invitation wording, image and RSVP link remain. SMS keeps its
existing text format; organizer-authored custom invitation text is preserved.

### POST `/api/whatsapp/send-event-invite`

Observed implementation:

- Requires an authenticated Supabase bearer token.
- Validates that the event belongs to the current authenticated user.
- Uses service-role Supabase for server-side data work.
- Calls shared `sendEventWhatsAppInvites` logic.

Shared behavior:

- loads `events`
- loads `invited_guests`
- normalizes and deduplicates guest phones
- builds personalized guest message
- sends via configured WhatsApp provider
- records `invitation_channel = 'whatsapp'`
- increments `messages_sent_count` via RPC

Provider selection in `lib/whatsappClient.js`:

1. GreenAPI when GreenAPI env vars exist
2. Meta WhatsApp Cloud API as fallback
3. no provider -> configuration error

GreenAPI behavior:

- serialized sending with configurable gap
- retries retryable HTTP responses
- treats HTTP 200 without `idMessage` as failure

Meta behavior:

- Graph API text messages
- accepts provider message id from response

Relevant environment:

- `GREENAPI_URL`
- `GREENAPI_TOKEN`
- `GREENAPI_ID_INSTANCE`
- optional `META_WHATSAPP_PHONE_NUMBER_ID`
- optional `META_WHATSAPP_ACCESS_TOKEN`
- `WHATSAPP_GREENAPI_SEND_GAP_MS`
- `WHATSAPP_GREENAPI_SEND_RETRIES`
- `WHATSAPP_SEND_TIMEOUT_MS`

## 5. WhatsApp groups (GreenAPI only)

### POST `/api/greenapi/create-event-group`

Purpose:

- Create or update a WhatsApp group for an event.

Auth:

- Supabase bearer token.
- Event ownership is validated against `events.user_id`.

Behavior:

- loads event and guest list
- normalizes guest phones
- skips invalid phones
- skips duplicate phone numbers
- creates GreenAPI group if event has no group
- otherwise adds participants one-by-one with a delay
- persists:
  - `whatsapp_group_id`
  - `whatsapp_group_invite_link`
  - `whatsapp_group_name`
- falls back to storing group metadata inside `event_details.whatsapp_group` when dedicated columns are unavailable

### GET `/api/greenapi/event-group-status?eventId=...`

Purpose:

- Return stored group metadata.
- If metadata is missing, try to recover a matching GreenAPI group by name/participants and persist it.

### POST `/api/greenapi/webhook`

Current behavior:

- Required shared-secret authentication; absent configuration fails closed. Payloads are not logged.
- With guest import enabled, processes personal-chat connection/table/contact messages through an atomic server-only RPC; `(instance, idMessage)` deduplicates retries.
- Acknowledges only committed processing. Bot confirmations use a durable outbox and a separate, default-off send flag.
- Owner API: POST `/api/greenapi/guest-import` (`connect`, `status`, `disconnect`); operator recovery: POST `/api/greenapi/guest-import-replies` (CRON_SECRET).
- See `.env.example` for WhatsApp import configuration.

## 6. Tranzila

### Current payment flow — owner decision, 2026-11-20

The owner requested the legacy payment sequence plus the explicit testing bypass.
The former checkout, checkout-success, checkout-notify, payment-status and
demo-result routes have been removed. There is no payment polling or manual
status-check button. The separate Jira chooser/demo callback was removed too.

- The package choice calls POST /api/tranzila/handshake with eventId, planId,
  quantity (add-ons only) and paymentMode=tranzila|simulate. Omitted mode means
  the configured gateway, never an implicit bypass. Ownership and canonical
  package pricing stay server-side. The old amount-only handshake request is
  replaced by this event-bound adapter in the new frontend.
- The form opens the legacy direct.tranzila.com terminal iframe with the existing
  Handshake token and success/failure/notify callbacks. Wallet fields and Apple
  Pay scripts follow the legacy integration; terminal capabilities remain a
  provider configuration concern.
- GET/POST /api/tranzila/success activates the package and posts the result to
  the parent, which continues immediately. Notify is not a prerequisite.
- GET/POST /api/tranzila/notify uses the same fulfillment helper. A duplicate
  success/notify cannot credit the package twice. There is no mandatory HMAC.
- Adaptation to the current database: pending receipt, owner binding, canonical
  price and atomic fulfillment remain on the server because billing writes are
  protected. Unlike legacy frontend persistence, success now commits through
  the existing billing RPC before notifying the UI. pdesc is the pending receipt
  UUID, not the display name. This is an implementation adaptation, not a byte
  copy of the old backend. No schema/grant changes are required.
- Page reloads use the existing owner-scoped event repository and selected_plan,
  not a new status endpoint. Messaging still enforces payment server-side.
- PAYMENT_TEST_MODE=true plus the matching development-project guard reveals
  the explicit bypass. A fake successful receipt and quota are recorded without
  a gateway call. Normal payment still uses the configured terminal. Add-ons
  have the same explicit bypass, never an implicit fake payment.
- Manual payment acceptance remains outstanding. No agent payment or send was
  performed. Notify still needs a public URL; the browser success redirect can
  return to localhost. DirectNG migration is not included.

### Legacy reference (historical implementation)

The sections below describe the original checkout, not the adapted handler's
current request/DB contract.

### POST `/api/tranzila/handshake`

Purpose:

- Create Tranzila handshake token before iframe checkout.

Input:

- `amount`

Behavior:

- validates positive amount
- uses `NEXT_PUBLIC_TRANZILA_TERMINAL`
- reads terminal password from several legacy-compatible env names
- test terminal `jira` can return a mock handshake when no password is configured
- production calls `https://api.tranzila.com/v1/handshake/create`

Response includes:

- `thtk`
- alias `token`
- `amount`
- `sum`

### Tranzila iframe frontend

Component:

- `components/TranzilaPayment.js`

Behavior observed:

- obtains handshake first
- submits hidden form into Tranzila iframe
- defines absolute success/failure/notify callback URLs
- listens for `postMessage`
- supports test mode
- conditionally enables Google Pay / Apple Pay for non-test terminal

### GET/POST `/api/tranzila/success`

Purpose:

- Render success HTML and communicate status to parent iframe/window.

Important:

- This handler itself does not perform the authoritative DB transaction insert.

### GET/POST `/api/tranzila/notify`

Purpose:

- server-to-server callback from Tranzila.

Behavior:

- checks response code
- inserts into `transactions`
- stores transaction metadata
- always replies 200, including on DB handling errors, to avoid Tranzila retries

Security concern observed in source:

- code comments explicitly state that production should validate notification signature or source IP.
- inspected handler does not implement that validation.

### GET/POST `/api/tranzila/failure`

Purpose:

- payment failure callback / iframe communication.

### `/api/tranzila/terminal-info`

Purpose:

- terminal/config related support endpoint.

## 7. Scheduled jobs

Configured in `vercel.json`.

### `/api/send-reminders`

Schedule:

- daily at 06:00 UTC

Purpose:

- find events at the configured reminder offset
- send reminders by the guest's original invitation channel
- avoid re-sending after `reminder_sent_at`
- supports SMS and WhatsApp reminder delivery

Default reminder offset:

- 5 days, controlled by `REMINDER_DAYS_BEFORE`

### `/api/archive-ended-events`

Schedule:

- daily at 21:10 UTC

Purpose:

- archive events whose calendar day has ended according to Israel timezone rules.

Protection:

- optional `CRON_SECRET`

## 8. Other server endpoints observed

- `/api/contact`
- `/api/apple-pay-file`
- `/api/image-proxy`
- `/api/setup-messages-column`
- `/api/meta/webhook`

These are not yet mapped in detail because they are lower priority for the new frontend contract.

## 9. New-frontend integration implications

Do **not** treat `YochananGolan/invite-me` as a simple backend API service.

It is a full Next.js application whose API routes and UI live together. Before implementation starts we must explicitly choose one of these integration strategies:

1. keep the legacy deployment running and call its API routes from the new frontend;
2. move/copy selected server routes into the new app;
3. expose equivalent backend functions elsewhere.

That decision is architecture-level and must be made before feature implementation.

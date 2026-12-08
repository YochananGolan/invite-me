# Legacy repository analysis — YochananGolan/invite-me

> Status: initial audit in progress  
> Source repository: https://github.com/YochananGolan/invite-me  
> Rule: legacy repository is read-only. This document belongs to the new frontend repository.

## 1. High-level stack

Observed on the current `main` branch:

- Next.js using the **Pages Router** (`pages/`)
- React
- Tailwind CSS 3
- Supabase for authentication and database access
- Vercel deployment
- Playwright end-to-end tests
- Hebrew / RTL UI
- Server-side logic implemented partly as Next.js API routes under `pages/api`

### Version note

`package.json` currently declares:

- `next ^16.1.1`
- `react ^19.2.3`
- `react-dom ^19.2.3`
- `@supabase/supabase-js ^2.55.0`

## 2. Repository shape

Important areas:

- `pages/` — page routes and public RSVP/event pages
- `pages/api/` — server-side API handlers
- `components/` — UI and the event-creation wizard
- `lib/` — Supabase, WhatsApp, RSVP and event helpers
- `supabase/migrations/` — database migrations
- `tests/` — Playwright E2E tests
- `docs/` and root-level Markdown files — integration notes

A major legacy hotspot is:

- `components/StepButtons.js` — ~575 KB and appears to contain a large portion of the event-creation workflow.

This should be treated as a reference source, not copied as the architecture of the new frontend.

## 3. Supabase / data access

`lib/supabaseClient.js` creates a browser Supabase client using:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

Sessions are persisted in localStorage with storage key `sb-auth`.

The project also uses a server-side `SUPABASE_SERVICE_ROLE_KEY` for operations that require privileged access, including reminder/guest flows.

Observed database entities and fields from code/migrations include at least:

- `events`
- `invited_guests`
- `user_settings`
- transaction/payment-related storage
- event message counts
- reminder timestamps
- WhatsApp group metadata
- invitation channel metadata

Observed RPC:

- `increment_event_messages_sent`

A complete data-model map is still pending.

## 4. Authentication

Current UI auth is centered around Supabase.

Observed behavior:

- email registration/login
- magic-link / OTP-by-email flow
- email pre-check API
- password reset endpoint
- local storage values such as `user_id` and `user_email`

Important gap versus the new project scope:

The current auth implementation inspected so far does **not** establish that the required new flows already exist for:

- Google login
- Facebook login
- phone OTP

These must be verified separately and should not be assumed to be ready.

## 5. Existing API / server-side functionality

The legacy project is not purely a frontend. It contains significant server-side behavior inside Next.js API routes.

Observed API areas:

### Auth

- `/api/auth/check-email`
- `/api/auth/login`
- `/api/auth/reset-password`

### RSVP

- `/api/guest-rsvp`
- public event/guest route under `pages/[eventId]/[guestId].js`

### SMS

- `/api/send-sms`
- `lib/activeTrailSms.js`

Provider: ActiveTrail.

### WhatsApp

Two integration families exist:

- GreenAPI
- Meta WhatsApp fallback

GreenAPI routes include:

- create event group
- event group status
- send event invite
- webhook
- development invite helper

Core sending logic is in:

- `lib/sendEventWhatsAppInvites.js`
- `lib/whatsappClient.js`

The code reads event data from `events`, guests from `invited_guests`, sends per-guest invitation messages, records `invitation_channel = 'whatsapp'`, and increments the event message counter.

### Tranzila

Existing routes include:

- handshake
- success
- failure
- notify
- terminal info

There is also:

- `components/TranzilaPayment.js`
- `TRANZILA_SETUP.md`
- `tranzila-authentication.md`
- `tranzila-iframe-integration.md`

The handshake flow has a mock fallback for the test terminal when credentials are not configured.

Payment behavior must be mapped carefully before reusing it. In particular, the success callback itself contains comments indicating transaction persistence is not handled there directly; the notify/transaction flow must be checked before defining the new integration contract.

## 6. Vercel / scheduled jobs

`vercel.json` currently configures cron jobs for:

- `/api/send-reminders` daily at 06:00 UTC
- `/api/archive-ended-events` daily at 21:10 UTC

The environment example contains settings for:

- Supabase
- public application URL
- Gmail SMTP
- ActiveTrail
- Tranzila
- cron authentication
- GreenAPI
- optional Meta WhatsApp

No real secrets should be copied into the new repository.

## 7. Invitation editor

No dedicated editor library such as Fabric.js or Konva is declared in the current `package.json`.

`html2canvas` is installed, but this alone is not evidence of a structured visual editor.

The legacy event wizard is concentrated in the very large `components/StepButtons.js`.

For the new project, the invitation editor should be treated as a new architectural subsystem rather than assuming the legacy implementation is reusable.

We still need a focused audit of the relevant sections of `StepButtons.js` to determine:

- what invitation editing functionality already exists
- how invitation state is represented
- how templates/images/text are stored
- how saved invitation data maps to Supabase
- what can be reused as data/API behavior versus UI code

## 8. Testing

The project includes Playwright with scripts for:

- full E2E
- mobile Chrome
- desktop smoke tests

This is useful reference material for defining regression coverage in the new frontend.

## 9. Initial risks / questions

1. **Legacy server code is coupled to the frontend repo.**  
   We need to decide whether the new frontend continues to call these existing Next API routes, whether they will remain deployed separately, or whether some code must move.

2. **Auth scope mismatch.**  
   New scope requires Google/Facebook/phone OTP, while the inspected legacy auth is primarily email-based.

3. **Large monolithic wizard.**  
   `StepButtons.js` is extremely large and should not be carried over as-is.

4. **Editor is the main technical unknown.**  
   There is no obvious dedicated canvas/editor dependency in the current package manifest.

5. **Database schema is only partially represented by migrations.**  
   The migration directory shown in the repo contains incremental changes, not obviously the full baseline schema.

6. **Integration behavior must be preserved, not guessed.**  
   WhatsApp, SMS, RSVP, Tranzila, reminders and archive logic already contain non-trivial business rules.

## 10. Next audit tasks

Before architecture is finalized:

- [ ] map all Supabase tables/columns used by the frontend
- [ ] map auth/session behavior end-to-end
- [ ] map event creation writes and reads
- [ ] map invitation data format
- [ ] map guest CRUD/import behavior
- [ ] map RSVP public flow
- [ ] map WhatsApp/SMS request and response contracts
- [ ] map Tranzila frontend/server contract
- [ ] inspect current dashboard/statistics logic
- [ ] inspect E2E tests for business-critical flows
- [ ] identify legacy code that should be reused verbatim versus treated only as reference

## 11. Current recommendation

Do not start implementation of the new frontend yet.

First finish the focused legacy audit and convert it into:

1. `docs/api-map.md`
2. `docs/data-model.md`
3. `docs/auth-map.md`
4. `docs/legacy-analysis.md` (this file)
5. architecture decisions for the new frontend

After that, create implementation issues with acceptance criteria and assign them to the four project milestones.

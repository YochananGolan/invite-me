# Legacy backend source (transfer record)

The transferred Next API backend originates from the legacy repository below.
This records the pinned source cut used as the read-only reference for transfer.

- Legacy source repo: `YochananGolan/invite-me`
- Pinned commit (SHA): `2d56a2232f6a895543aadb9a4621409f1d654755`
- Commit date: 2026-09-28 17:24:22 +0300
- Target repo: `levkorsy/meet-m` (single root Next.js app)

The legacy checkout is READ-ONLY; everything below was copied from it, never
modified in place.

## Scope note

Only the backend transferred: the Pages Router API, `lib/*` (split into
`src/lib` + `src/domain`), the Supabase migrations, the Apple Pay `.well-known`
file, and platform config (`vercel.json`). The legacy React frontend was NOT
copied. Two diagnostic endpoints were deliberately excluded (see the inventory
below).

**Router location:** Next.js 16 requires the Pages Router and the App Router to
live under the same parent folder. Since the new frontend uses the App Router at
`src/app/`, the transferred API lives at `src/pages/api/*` (co-located under
`src/`) rather than a repo-root `pages/`. Every route URL (`/api/*`) is
preserved byte-for-byte — the `src/` prefix does not affect the URL. The
inventory table below lists each route by its legacy `pages/api/...` path; the
transferred file sits at the identical path under `src/pages/`.

## Route inventory (M1-03 acceptance artifact)

Status vocabulary is exactly three canonical values — **moved | adapted |
deferred** — one per row; all nuance lives in the Reason column.

- **moved** = transferred verbatim (TypeScript annotations only; no logic/wiring change).
- **adapted** = transferred with a contract-preserving change (a security fix and/or an inline supabase client rewired to a shared factory at its existing privilege level).
- **deferred** = physically transferred but not activated/verified in this migration.

| Legacy route                                  | Status                     | Reason / action                                                                                                                                                                       |
| --------------------------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pages/api/guest-rsvp.js`                     | adapted                    | Public RSVP. Inline service-role client rewired to `server.ts`; the `SERVICE_ROLE \|\| ANON` fallback dropped. HTTP contract unchanged.                                               |
| `pages/api/whatsapp/send-event-invite.js`     | adapted                    | Anon bearer `authClient` → `anon-server.ts`; service-role ownership/counter client → `server.ts`. All-keys-required guard preserved. No real sends.                                   |
| `pages/api/greenapi/send-event-invite.js`     | moved                      | Pure alias — imports and re-exports the whatsapp handler, builds no client. Transferred verbatim.                                                                                     |
| `pages/api/send-sms.js`                       | adapted                    | Service-role client → `server.ts` (fallback dropped); bearer/ownership guard moved BEFORE any send, returns the standard auth-failure response. No real sends.                        |
| `pages/api/send-reminders.js`                 | adapted                    | Service-role client → `server.ts` (fallback dropped). `Asia/Jerusalem`, `reminder_sent_at`, channel and `CRON_SECRET` guard preserved. Cron in `vercel.json`.                         |
| `pages/api/archive-ended-events.js`           | adapted                    | Service-role client → `server.ts` (fallback dropped). `Asia/Jerusalem` lifecycle preserved. Cron in `vercel.json`.                                                                    |
| `pages/api/tranzila/handshake.js`             | deferred                   | Transferred as-is; activation deferred — no test terminal creds.                                                                                                                      |
| `pages/api/tranzila/success.js`               | deferred                   | Callback/UI bridge transferred as-is; test-terminal verification deferred.                                                                                                            |
| `pages/api/tranzila/failure.js`               | deferred                   | Callback/UI bridge transferred as-is; verification deferred.                                                                                                                          |
| `pages/api/tranzila/notify.js`                | adapted                    | Module-level anon client → `anon-server.ts` (privilege preserved, NOT escalated); added signature/source validation + idempotency before any insert. Deferred until test creds exist. |
| `pages/api/tranzila/terminal-info.js`         | deferred                   | Transferred as-is; inactive pending the payment feature. Returns no secret values.                                                                                                    |
| `pages/api/auth/check-email.js`               | adapted                    | Branching preserved: admin branch → `server.ts`, anon else-branch → `anon-server.ts`. Response shapes unchanged.                                                                      |
| `pages/api/auth/login.js`                     | adapted                    | Branching preserved: admin branch → `server.ts`, anon else-branch → `anon-server.ts`. Magic-link token preserved for compatibility (scheme revisit M1-06).                            |
| `pages/api/auth/reset-password.js`            | adapted                    | Already service-role-only; `supabaseAdmin` → `server.ts` (pure module-resolution change). Reset function + allowlisted redirect preserved.                                            |
| `pages/api/greenapi/create-event-group.js`    | deferred                   | WhatsApp group flow transferred physically (verbatim, inline clients retained); activate only if production uses it.                                                                  |
| `pages/api/greenapi/event-group-status.js`    | deferred                   | Transferred with the group flow (verbatim).                                                                                                                                           |
| `pages/api/greenapi/webhook.js`               | deferred                   | Transferred as-is; live GreenAPI config verification deferred.                                                                                                                        |
| `pages/api/meta/webhook.js`                   | deferred                   | Transferred as-is; only if Meta fallback is actually used.                                                                                                                            |
| `pages/api/contact.js`                        | deferred                   | Transferred as-is; SMTP stays server-side. Activate only if the contact form is in the approved product.                                                                              |
| `pages/api/apple-pay-file.js`                 | adapted                    | Apple Pay domain verification via the static `.well-known` file + `next.config.js` rewrite + `vercel.json` header.                                                                    |
| `pages/api/image-proxy.js`                    | deferred                   | Transferred as-is with its existing hostname allowlist; not activated pending policy (type/size limits + timeout).                                                                    |
| `pages/api/health.ts`                         | moved                      | NEW safe GET health probe added for the dev smoke (no legacy equivalent).                                                                                                             |
| `pages/api/setup-messages-column.js`          | not transferred (excluded) | Schema changes go through versioned SQL migrations, never a public setup endpoint. Excluded from runtime entirely.                                                                    |
| `pages/api/greenapi/dev-whatsapp-template.js` | not transferred (excluded) | Diagnostic endpoint kept out of production. The legacy dev-send-event-invite redirect is also dropped.                                                                                |

## Transferred lib / domain modules

| Legacy module                     | Target                                  | Notes                                                                                         |
| --------------------------------- | --------------------------------------- | --------------------------------------------------------------------------------------------- |
| `lib/supabaseClient.js`           | `src/lib/supabase/browser.ts` (new)     | Anon/public client-session factory; fail-fast on missing public URL/anon key.                 |
| _(inlined per route in legacy)_   | `src/lib/supabase/server.ts` (new)      | `import 'server-only'`; service-role factory; fail-fast on missing service key.               |
| _(no legacy module)_              | `src/lib/supabase/anon-server.ts` (new) | Server-side no-session anon factory for the anon callers.                                     |
| `lib/whatsappClient.js`           | `src/lib/whatsappClient.js`             | Verbatim (GreenAPI/Meta fallback, timeout, retry, provider message id).                       |
| `lib/sendEventWhatsAppInvites.js` | `src/lib/sendEventWhatsAppInvites.js`   | Debug remote-HTTP transport removed from default production config; logic otherwise verbatim. |
| `lib/activeTrailSms.js`           | `src/lib/activeTrailSms.js`             | Verbatim.                                                                                     |
| `lib/fetchGuestRsvp.js`           | `src/lib/fetchGuestRsvp.js`             | Service-role client → `server.ts`; `SERVICE_ROLE \|\| ANON` fallback dropped.                 |
| `lib/inviteUrl.js`                | `src/lib/inviteUrl.js`                  | Verbatim.                                                                                     |
| `lib/archiveEndedEvents.js`       | `src/domain/archiveEndedEvents.js`      | Verbatim; `Asia/Jerusalem` lifecycle preserved.                                               |
| `lib/eventLifecycle.js`           | `src/domain/eventLifecycle.js`          | Verbatim; `Asia/Jerusalem` native Date/Intl logic preserved.                                  |
| `lib/guestStats.js`               | `src/domain/guestStats.js`              | Verbatim.                                                                                     |
| `lib/rsvpLabels.js`               | `src/domain/rsvpLabels.js`              | Verbatim.                                                                                     |
| `lib/guestIdentity.js`            | `src/domain/guestIdentity.js`           | Verbatim except the `normalizePhoneNumber` import repointed to `../lib/whatsappClient`.       |

## Migrations carried (order preserved, names unchanged)

Carried into `supabase/migrations/` — NOT re-applied blind (production history
reconciled separately in M1-05):

1. `20260222000000_add_messages_sent_count.sql`
2. `20260222100000_add_reminder_sent_at.sql`
3. `20260224100000_increment_messages_sent_atomic.sql`
4. `20260224121000_add_additional_packages.sql`
5. `20260426133000_add_whatsapp_group_metadata.sql`
6. `20260613103000_add_invitation_channel_to_guests.sql`
7. `20260618120000_add_event_wizard_started_to_user_settings.sql`

## Platform config / assets carried

- `vercel.json` — two crons (`/api/send-reminders` `0 6 * * *`, `/api/archive-ended-events` `10 21 * * *`) + Apple Pay `.well-known` header.
- `public/.well-known/apple-developer-merchantid-domain-association` — carried byte-for-byte (9094 bytes).
- `next.config.js` — Apple Pay rewrite + Supabase env passthrough + `images.remotePatterns` (established in FEAT-001).

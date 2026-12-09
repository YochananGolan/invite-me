# Independent provider test modes

Owner-approved development capability, 2026-11-17. These switches simulate
provider operations and are separate from the customer's ordinary payment flow.

| Server environment variable | `true`                                                             | `false` / unset                   |
| --------------------------- | ------------------------------------------------------------------ | --------------------------------- |
| `PAYMENT_TEST_MODE`         | Allows simulated checkout and the temporary payment-method chooser | Existing legacy Tranzila checkout |
| `SMS_TEST_MODE`             | Simulated SMS acceptance, no ActiveTrail call                      | Existing ActiveTrail sending      |
| `WHATSAPP_TEST_MODE`        | Simulated text acceptance, no Green API/Meta call                  | Existing WhatsApp provider        |

Each flag is independent. Payment simulation does not simulate messages. Supabase
Auth OTP settings are separate. Flags are server-only and never read from a request,
browser storage or NEXT_PUBLIC variable. `PROVIDER_TEST_PROJECT_REF` must match the
project in `NEXT_PUBLIC_SUPABASE_URL` when a flag is true; a missing/mismatched
project blocks the operation instead of falling back to a real provider.

## Payment and sending contracts

Checkout preserves login, ownership, archive, guest-count and server-price checks.
Test transactions carry `transaction_data.provider_test_mode=true` and use the
existing atomic `fulfill_invitation_payment` RPC to credit the package. No gateway
charge, handshake or Notify is invented. Checkout returns
`{mode:'mock',isTestPayment:true,paymentId}`; status exposes `isTestPayment`, not
the legacy browser-only `isMock`. The old handshake endpoint is blocked in payment
simulation; legitimate real Notify callbacks remain unchanged.

Test checkout cannot replace a genuinely paid package; test add-ons require a
test base checkout. All add-on checkout paths require a usable successful base
payment before talking to the gateway, preventing a real add-on from legitimizing
an earlier simulated base quota after the payment test flag is disabled.

Page access, first sends and resend authorization exclude test transactions
after `PAYMENT_TEST_MODE` is disabled. Filtering uses the official
[Supabase OR contract](https://supabase.com/docs/reference/javascript/or) and JSON
text extraction, including real rows with null transaction data. No schema migration
is needed: the existing billing RPC and JSON column are reused.

Message simulation is at the server provider boundary, covering direct API calls,
first invitations, resends and reminders. Ownership, quotas and channel writes still
run. A simulated acceptance is not delivery. Counters and channels are updated for
the workflow, so use fresh events/guests when switching to real sends: deduplication
may skip previously simulated recipients. RSVP responses are not modified.

WhatsApp bot replies are drained with `test-*` IDs when its flag is enabled;
they do not queue up to be sent after disabling it. Incoming contact import remains
operational. Group creation, discovery and participant mutations are blocked before
a provider call rather than creating fake group links.

Three booleans are passed directly from the server RootLayout through
`ProviderTestModeProvider`; no credentials are serialized. The temporary notice
and package chooser read that context without a network request. The former
`/api/provider-test-modes` endpoint and its client service were deleted at the
owner's request on 2026-11-20. No replacement endpoint or public env flags were
added. This follows the installed Next.js server/client guide's Context Providers
section (`node_modules/next/dist/docs/01-app/01-getting-started/05-server-and-client-components.md`).
Provider mutation routes still read and validate env themselves, independently
of the displayed values.

Removal checks passed: ESLint on the seven changed UI/context files, formatting,
production webpack build, and `npm run typecheck` after Next regenerated its route
types. The build manifest has no `/api/provider-test-modes` entry; source code has
no endpoint/service references. No functional tests, payments or deployment ran.

## Configuration and release

### Client delivery must use real configuration

Start client env from `.env.example`, not from the developer's `.env.local` or
Vercel test stand. Disable `PAYMENT_TEST_MODE`, `SMS_TEST_MODE`,
`WHATSAPP_TEST_MODE` and the obsolete browser mock flag;
remove the development-only `PROVIDER_TEST_PROJECT_REF`, then rebuild. Defaults
are off. No test menu/notice is shown, and the server rejects simulated
requests even if manually forged. Test-marked payments cannot authorize sends.

Keep the existing development-project binding during testing. If those test env
values are accidentally copied to a different client Supabase project, the guard
fails closed rather than granting test quota. It is checked on the server during
page rendering/build as well. Follow the mandatory client-delivery section of
`docs/owner-handover-checklist.md`; hiding buttons alone is insufficient.

No additional flag, provider API, dependency or deployment service was added for
this cleanup. Tests, payment operations and deployment remain owner-authorized
actions; none were run to validate this change.

### Current payment controls — 2026-11-20

The owner requested the legacy payment sequence plus one explicit bypass.
When PAYMENT_TEST_MODE=true and the development project matches, each package's
Choose button offers the configured Tranzila terminal or Skip payment. Add-on
purchase also has an explicit Skip payment button. Normal payment is always
real, even with the flag on; simulation runs only after choosing the bypass.

Both enter the event-bound /api/tranzila/handshake adapter. It preserves server
ownership/pricing checks and records the pending receipt. The bypass fulfills
it with provider_test_mode=true without contacting Tranzila. No flag means no
bypass UI, and forged simulate requests are rejected server-side.

The real iframe uses the legacy /success, /failure and /notify callbacks. Success
activates the package immediately and returns the result to the UI, without
waiting for Notify. Success and Notify share existing atomic fulfillment, so
repeated returns do not duplicate quota. DB writes remain server-side because
billing columns are protected in the current schema. This is the explicit
adaptation to the new database, not unchanged legacy persistence code.

Removed: payment-status API and polling, manual Check payment button, separate
checkout/checkout-success/checkout-notify routes, the Jira option and demo-result.
TRANZILA_DEMO_MODE and TRANZILA_NOTIFY_SECRET have no active consumer and are
removed from .env.example. Stale local/deployment values are inert; they were
not modified remotely. DirectNG migration has not been implemented.

No tests, card operations or sends are run without the owner's instruction.
No schema migration is required for this change.

# Local payment and messaging mocks

Temporary frontend development mode for the creation flow while provider integration remains in a later milestone.

## Enable / disable

The ignored root `.env.local` is configured with:

```dotenv
NEXT_PUBLIC_LOCAL_PROVIDER_MOCKS=true
```

Use `next dev` and open `http://localhost:3000` (loopback alternatives: `127.0.0.1` and `[::1]`). The mode requires **all three** conditions: `NODE_ENV=development`, the explicit flag, and a loopback browser hostname. It is disabled during SSR and in production builds even if the flag was accidentally set to true. A Hebrew notice identifies the simulated flow on package selection, sending and completion screens.

To disable it, set the flag to `false` and restart the dev server if it has not reloaded the environment. Next.js loads root `.env.local` and inlines `NEXT_PUBLIC_` variables into browser code; see [official environment-variable documentation](https://nextjs.org/docs/app/guides/environment-variables).

## What is persisted

- Existing login and direct Supabase repositories remain real; RLS still gates access to events and guests.
- Package selection is allowed for an owned draft with at least one guest, enough package capacity, no real sent messages, and no previously purchased package. It saves `selected_plan`, `allowed_guests` and the existing step-four checkpoint in Supabase.
- `event_details.local_mock_checkout=true` identifies the local selection. `checkout_required=true` remains set: a real backend send still requires a verified payment when mock mode is off.
- No successful payment is inserted into `transactions`. No Tranzila handshake, payment iframe or provider callback is used.
- A receipt bound to the event owner and chosen plan is kept only in browser localStorage under `meet-m:local-provider-mock:v1:<eventId>`. It contains IDs and simulation state, not card details, phone numbers or message content.
- WhatsApp/SMS simulation validates the event's selected recipients and package quota, records channel/guest IDs locally, and skips duplicates. It does not call messaging endpoints or update real guest invitation channels, send counters or delivery records.
- Completion is local too. It opens the success screen without marking the real event active or changing its real progress to step five.
- WhatsApp group creation is blocked in mock mode; group status reports no group. This prevents unrelated provider calls while testing the local creation flow.

The mock gate and local receipt are UI development aids, not authentication or payment authorization. Production handlers and verified-payment checks are unchanged and do not accept the local receipt/marker as payment.

## Manual flow

1. Sign in locally and create/resume an unpaid draft with test guests and phone numbers.
2. Choose a package: it is saved, and the sending screen opens directly.
3. Choose WhatsApp or SMS: the local receipt records the simulation, and the success screen opens.
4. Refreshing preserves the local simulation in the same browser/origin. To repeat it, remove only that event's `meet-m:local-provider-mock:v1:` entry in DevTools localStorage, then reopen its package-selection URL. Avoid clearing unrelated auth storage.

Production/deployed hosts ignore this mode. When disabled, services use the original same-origin checkout and messaging APIs. Real integration acceptance is still pending the provider milestone.

## Verification

Tests cover the development/hostname/flag gate, production exclusion, owner/plan matching, draft/package validation, no provider HTTP calls in mock mode, duplicate-send handling, checkout redirect without iframe, local-only completion and unchanged real finalization. Browser verification uses the existing fourth-step preview to confirm the configured notice appears without provider requests; it does not create or send real test events.

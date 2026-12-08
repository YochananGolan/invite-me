# Legacy reuse plan — invite-me → new Meet-M frontend

> Source reviewed: `YochananGolan/invite-me` (`main`)  
> Target repository: `levkorsy/meet-m`  
> Rule: the legacy repository is read-only.

## Decision categories

- **REUSE** — business logic / contract worth carrying forward with minimal change.
- **ADAPT** — preserve behavior, but rewrite the implementation to fit the new architecture.
- **REWRITE** — rebuild from the product requirement and Figma; legacy code is reference only.
- **DO NOT COPY** — legacy implementation is too coupled, fragile, or misleading to use as a base.

---

## 1. Authentication

### Supabase Auth foundation — ADAPT

Keep:

- Supabase as the current identity provider unless a later architecture decision changes it.
- real Supabase sessions / access tokens for protected server actions.
- bearer-token validation for ownership-sensitive APIs.

Rewrite:

- client session management.
- route protection.
- auth UI.

Reason:

- legacy mixes real Supabase session state with custom `user_id/user_email` localStorage state.
- the new scope adds Google, Facebook and phone OTP flows not established by the inspected legacy implementation.

### Custom localStorage auth state — DO NOT COPY

Do not reproduce:

- localStorage as a second authentication source of truth.
- fallback identity by email when canonical Supabase user id is missing.

Compatibility may still be needed for old data, but it must be handled explicitly at the data boundary.

---

## 2. Event lifecycle

### `lib/eventLifecycle.js` rules — REUSE / ADAPT

Preserve the business rules:

- Israel timezone (`Asia/Jerusalem`).
- active / draft / archived semantics.
- event-day comparison behavior.
- explicit wizard-draft semantics.
- automatic archive of ended events.
- single operable/current event concept.
- paid-wizard resume logic where it still applies to the new UX.

Do not simply copy every browser-storage helper.

Recommended:

- extract lifecycle rules into small tested domain functions in the new codebase.
- keep DB state authoritative where possible.

### Browser wizard state — REWRITE

Legacy uses many localStorage/sessionStorage keys and recovery paths.

The new wizard should have:

- one explicit persisted draft model;
- one state owner;
- clear DB/local boundary;
- versioned draft data where needed.

---

## 3. Event creation / details

### Event type list and conditional required fields — REUSE

Useful legacy business information:

- supported event types.
- per-event-type fields.
- validation that event date is not in the past.
- wedding-specific chuppah fields and other event-specific inputs.

Implementation should be rewritten to match Figma and the new form architecture.

### `saveEventToSupabase` in `StepButtons.js` — DO NOT COPY

It currently combines:

- event persistence;
- invitation persistence;
- plan limits;
- add-ons;
- user settings;
- legacy schema fallbacks;
- progress tracking;
- UI side effects.

Target:

- small event repository/service functions;
- separate invitation document persistence;
- separate billing/quota state.

---

## 4. Invitation editor

### Legacy design picker — REWRITE

Observed legacy behavior:

- fixed list of background/template images.
- editable invitation text.
- font selection.
- per-line styles.
- saved into `event_details`.
- guest page overlays text on the selected background.

Important:

- `generateInvitationBlob` does **not** generate the final invitation image anymore; it verifies the background and returns `null`.
- the saved invitation is essentially background + text/style metadata.

### New visual editor — REWRITE from scratch

The contract requires:

- text/image/background editing;
- templates;
- drag;
- resize;
- rotate;
- alignment;
- layers;
- undo/redo;
- preview/save;
- mobile editing.

The legacy dependency manifest contains no Fabric.js/Konva-style scene editor.

Do not model the new editor as an extension of `StepButtons.js`.

Create:

- a dedicated editor subsystem;
- an explicit versioned invitation document schema;
- transform/layer/history model;
- deterministic save/restore.

Legacy invitation fields should only be used for migration/backward compatibility if required.

---

## 5. Guests

### Guest domain fields — REUSE

Preserve the existing business data where compatible:

- name;
- phone;
- table number;
- RSVP status;
- adult/child counts;
- meal preferences;
- allergy details;
- invitation channel.

### Guest identity / dedupe behavior — REUSE / ADAPT

Useful logic exists in:

- `lib/guestIdentity.js`
- `lib/guestStats.js`

Preserve:

- phone normalization;
- duplicate handling;
- report deduplication rules where confirmed by the client.

Move to tested utility/domain modules.

### Manual guest add flow — ADAPT

Current behavior:

- create guest row;
- construct RSVP link;
- send WhatsApp/SMS;
- delete failed guest in some failure paths.

Do not keep this tightly coupled to UI state.

Create explicit actions such as:

- `createGuest`
- `sendInvitation`
- `resendInvitation`
- `deleteGuest`

---

## 6. Excel import

### XLSX parsing and validation rules — REUSE / ADAPT

Legacy import expects:

- column A: full name;
- column B: table number;
- column C: phone.

It:

- reads the first worksheet;
- skips empty rows;
- normalizes 9-digit Israeli mobiles by adding leading 0;
- validates required fields;
- previews row errors;
- deduplicates against existing guests and within the import batch;
- bulk inserts valid guests.

These are useful established behaviors.

### Import UI — REWRITE

New Figma should drive:

- upload UX;
- mapping/preview;
- error display;
- bulk-action flow.

Contract says Excel/CSV. Legacy inspected implementation proves XLS/XLSX flow; CSV behavior was not established in the reviewed code and must be implemented/verified separately.

---

## 7. WhatsApp

### Provider client logic — REUSE / ADAPT

Strong reusable behavior exists in:

- `lib/whatsappClient.js`
- `lib/sendEventWhatsAppInvites.js`

Useful behavior:

- Israeli phone normalization;
- GreenAPI preference with Meta fallback;
- timeouts;
- retries;
- GreenAPI success validation by `idMessage`;
- serialized GreenAPI sending;
- provider message id capture;
- guest invitation-channel update;
- message counter increment.

Recommended:

- move provider/server logic into a clean server-only module.
- preserve interface contracts rather than importing legacy UI code.

### WhatsApp group functionality — REUSE / ADAPT

Existing business behavior is substantial:

- create group;
- add participants;
- skip duplicate/invalid phones;
- recover group by metadata/name/participants;
- persist group metadata.

This is worth preserving if the new product still needs group behavior.

### Webhook — ADAPT

Current GreenAPI webhook mostly authenticates/logs and acknowledges.

If the new product needs delivery/read state:

- extend with durable event processing rather than assuming current webhook already supplies it.

---

## 8. SMS / ActiveTrail

### `lib/activeTrailSms.js` behavior — REUSE / ADAPT

Preserve:

- Israeli phone formatting;
- message placeholders;
- operational-message API contract;
- per-recipient result handling.

Move secrets/provider code to server-only modules.

### `/api/send-sms` counter logic — REUSE

The atomic counter strategy is valuable:

1. DB RPC;
2. optimistic-lock fallback;
3. last-resort update.

Prefer the RPC as the supported production path and test it explicitly.

---

## 9. RSVP

### Public RSVP data contract — REUSE / ADAPT

Preserve:

- public guest-specific link concept;
- eventId + guestId lookup;
- approved/rejected status;
- adult/child counts;
- meal/allergy fields;
- invitation display.

### Current public API security model — REVIEW BEFORE REUSE

Current endpoint can use service role for unauthenticated RSVP operations and allows `Access-Control-Allow-Origin: *`.

Before target implementation:

- define whether IDs alone are considered sufficient capability tokens;
- consider signed/random RSVP tokens;
- restrict CORS if possible.

---

## 10. Payments / Tranzila

### Tranzila iframe + handshake contract — REUSE / ADAPT

Preserve known provider behavior:

- handshake before checkout;
- exact amount matching;
- success/failure/notify URLs;
- iframe/postMessage integration;
- test terminal behavior;
- Apple Pay / Google Pay flags only when supported.

### Legacy UI component — REWRITE

`components/TranzilaPayment.js` is large and UI-coupled.

Build the new payment UI from Figma while preserving the server/provider contract.

### Notify security — MUST FIX / DO NOT COPY AS-IS

The current notify handler contains a comment saying production should validate request signature/IP, but the inspected handler does not perform that validation.

Do not copy this security gap.

---

## 11. Reports / dashboard

### Domain calculations — REUSE

Good reusable functions exist in `lib/guestStats.js`:

- RSVP bucket stats;
- approved headcount;
- special meals;
- table summary;
- deduplication;
- approved-by-table rows.

### Recharts/UI — ADAPT or REWRITE

Legacy uses Recharts and a large amount of report UI inside `StepButtons.js`.

Use Figma as source of truth for the new dashboard.

### Excel report export — REUSE / ADAPT

Legacy has established export behavior using `xlsx-js-style`:

- approved guests;
- rejected guests;
- pending guests;
- approved guests by table;
- formatted XLSX output.

The export transformation logic is reusable after extraction from UI state.

---

## 12. Scheduled jobs

### Reminder job — REUSE / ADAPT

Preserve:

- configured days-before-event;
- one reminder per event using `reminder_sent_at`;
- original invitation channel;
- SMS / WhatsApp split.

Verify exact product wording and whether reminders should be event-level or per-guest before finalizing.

### Archive job — REUSE

The current Israel-timezone archive concept is worth preserving.

---

## 13. Tests

### Playwright setup — REUSE / EXPAND

Keep Playwright.

Current coverage observed:

- desktop homepage smoke;
- mobile homepage/nav smoke;
- authenticated mobile guest list/search/charts/swipe flows.

Important weakness:

- current tests cover only a small slice of the business-critical system.
- test helper appears to expect an email/password login UI while the inspected current `AuthModal` implements a different email login flow. This suggests test/code drift and must not be treated as authoritative behavior.

New minimum E2E coverage should include:

- auth methods;
- create event;
- save/reload draft;
- editor save/restore;
- guest manual add;
- Excel/CSV import;
- RSVP;
- send/resend invitation;
- reports;
- payment happy path using safe test configuration.

---

## 14. Explicit DO NOT COPY list

Do not use these as the structural foundation of the new app:

- `components/StepButtons.js` as a monolithic wizard.
- dual Supabase/localStorage auth source of truth.
- broad browser-storage state machine.
- schema-error fallbacks spread throughout UI code.
- payment notify callback without production verification.
- UI components with server/business logic mixed directly into them.
- invitation editor represented only as background + line styles for the new Stage 2 requirements.

---

## 15. Recommended target boundaries

The new codebase should separate at least:

```
src/
  features/
    auth/
    events/
    editor/
    guests/
    messaging/
    rsvp/
    payments/
    dashboard/
  domain/
  services/
  components/
  pages-or-routes/
```

See the current repository for the implemented project structure.

Core rule:

**Preserve legacy business behavior where it is valuable; do not preserve legacy component structure.**

---

## 16. Legacy audit completion status

The focused audit is now sufficient to begin architecture design.

Known enough to design:

- auth boundary;
- event lifecycle;
- event persistence;
- invitation persistence limitations;
- guest model/import;
- messaging integrations;
- RSVP;
- Tranzila;
- reports/export;
- scheduled jobs;
- current test coverage.

Still require live environment/backend confirmation later:

- full production Supabase schema;
- RLS;
- RPCs;
- current Vercel environment variables (names only, never secret values);
- exact production provider configuration;
- whether old records use email-based `user_id`;
- whether CSV import already exists elsewhere;
- whether current Figma requires all legacy WhatsApp-group features.

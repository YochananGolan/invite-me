# Legacy data-model map

> Source: observed reads/writes in `YochananGolan/invite-me`.  
> This is a behavioral map, not a guaranteed complete database schema. The repository contains incremental migrations, but no complete baseline schema was identified in the inspected files.

## 1. `events`

Central event record.

Observed fields:

- `id`
- `user_id`
- `event_type`
- `event_details`
- `status`
- `created_at`
- `invitation_path`
- `messages_sent_count`
- `reminder_sent_at`
- `selected_plan`
- `additional_packages`
- `whatsapp_group_id`
- `whatsapp_group_invite_link`
- `whatsapp_group_name`

Observed lifecycle statuses/semantics:

- `active`
- `draft`
- `archived`

Legacy placeholder event type:

- `טיוטה`

### `event_details`

Flexible JSON object.

Observed metadata keys:

- `pricing_plan`
- `invitation_text`
- `custom_invitation_text`
- `invitation_text_lines`
- `line_styles`
- `font`
- `font_css`
- `template_src`
- `status`
- `progress_step`
- `whatsapp_group`
- `start_datetime`
- `selected_plan`

Observed event-specific details:

- `brideName`
- `groomName`
- `brideParents`
- `groomParents`
- `boyName`
- `boyParents`
- `girlName`
- `girlParents`
- `babyParents`
- `birthdayName`
- `birthdayAge`
- `businessName`
- `businessContact`
- `date`
- `time`
- `chuppahTime`
- `hallName`
- `hallAddress`
- `customEventDescription`
- `hostName`

Observed event types:

- חתונה
- חינה
- מסיבת אירוסין
- בר מצווה
- בת מצווה
- ברית
- בריתה
- יום הולדת
- אירוע עסקי
- הפרשת חלה

### WhatsApp group fallback

When dedicated group columns are unavailable, code stores:

`event_details.whatsapp_group`:

- `groupId`
- `groupInviteLink`
- `groupName`

## 2. `invited_guests`

Observed fields:

Identity/contact:

- `id`
- `event_id`
- `first_name`
- `last_name`
- `phone`

RSVP:

- `status`
- `adults`
- `children`

Meal/preferences:

- `veg_adults`
- `veg_children`
- `vegan_adults`
- `vegan_children`
- `glatt_adults`
- `glatt_children`
- `celiac_adults`
- `celiac_children`
- `allergy_adults`
- `allergy_children`
- `allergy_note`
- `notes`: nullable independent guest comment, at most 2000 characters. Migration `20261117111706_guest_rsvp_notes.sql` applied to meet-m-dev on 2026-11-17 with release approval; does not overwrite `allergy_note`.

Operations/reporting:

- `table_number`
- `invitation_channel`
- `created_at`
- `updated_at`

Observed invitation channels:

- `sms`
- `whatsapp`

Observed RSVP buckets:

- `approved`
- `rejected`
- `pending`

Business logic:

- duplicate guest records are deduped for statistics using a derived guest identity key
- when duplicates exist, the preferred record is selected by status priority, updated time, then headcount
- reports group approved guests by `table_number`

## 3. `user_settings`

Observed indirectly through lifecycle and migrations.

Known/used concepts include:

- paid plan
- active event pointer
- wizard started state
- additional package count

Observed migration:

- `event_wizard_started` was added to user settings.

Exact full schema is still unverified.

## 4. `users`

Observed as a fallback lookup table in auth APIs.

Known fields referenced:

- `id`
- `email`

Important:

- It is not yet established whether this table is canonical, legacy-only, or synchronized with Supabase Auth.

## 5. `transactions`

Written by Tranzila notify callback.

Observed fields:

- `confirmation_code`
- `response_code`
- `amount`
- `currency`
- `transaction_type`
- `transaction_index`
- `token`
- `last_4_digits`
- `card_expiry`
- `credit_type`
- `description`
- `status`
- `transaction_data`
- `created_at`

Observed status values:

- `success`
- `failed`

A separate root SQL file exists:

- `supabase-transactions-table.sql`

This should be checked against production before treating it as authoritative.

## 6. Database functions / RPC

Observed:

- `email_exists(p_email)`
- `increment_event_messages_sent(p_event_id, p_delta)`

## 7. Supabase Storage

Observed bucket:

- `invites`

Use:

- public invitation asset path via `events.invitation_path`

Resolution:

- if path is not already absolute, code calls `supabase.storage.from('invites').getPublicUrl(...)`

## 8. Event lifecycle rules

Source:

- `lib/eventLifecycle.js`
- `pages/_app.js`

Timezone:

- `Asia/Jerusalem`

Behavior:

- event date comes from `event_details`
- past events are archived
- one current event is promoted to `active`
- other active rows may be demoted to `draft`
- explicit wizard drafts are preserved
- draft/paid-flow state is also stored partly in user settings and browser storage

This lifecycle logic is business-critical and should be modeled explicitly in the new app rather than reimplemented ad hoc.

## 9. Browser-persisted domain state

The legacy app stores significant workflow state in browser storage.

Observed keys include:

- `savedEventDetails`
- `selectedEventType`
- `selectedDesign`
- `finishedSteps`
- `draftEvent`
- `newEventStarted`
- `selectedPlan`
- `user_plan_code`
- `additionalPackages_global`
- payment-pending fields
- `user_id`
- `user_email`

There is also sessionStorage state for wizard auto-resume/dismiss behavior.

Implication:

- the database alone is not the full legacy state model.

## 10. Invitation model — current evidence

The legacy code clearly stores invitation-related metadata in `event_details`, including:

- template source
- text
- line styles
- font metadata

However, the inspected source does **not** establish a robust generic scene/document model for:

- arbitrary positioned elements
- resize transforms
- rotation
- layer ordering
- undo/redo history

No Fabric.js/Konva-style editor dependency exists in the current package manifest.

Therefore the new image/invitation editor should not inherit an assumed legacy schema. Its persistence model needs an explicit new design.

## 11. Missing facts before schema decisions

Still need to verify against production/backend access:

- complete baseline schema
- RLS policies
- foreign keys
- indexes
- exact `user_settings` columns
- exact `events` column types/defaults
- exact `invited_guests` column types/defaults
- whether historical `user_id` values include emails
- current Storage bucket policies
- all RPC definitions
- whether transactions schema matches current production

Until then this document is a usage map, not a migration spec.

## 12. Baseline reconciliation (authoritative)

The baseline migration `supabase/migrations/20260101000000_baseline.sql`
reconstructs the pre-increment schema 1:1 from legacy code evidence. It is now
the schema source of truth. The deltas below reconcile the usage map above with
what the baseline defines (each cites legacy evidence; previously-flagged
"unverified" items are resolved where legacy code establishes them, and remain
flagged where it does not).

### Resolved against the baseline

- **`events.allowed_guests` exists** (integer, nullable). Was missing from §1.
  Evidence: insert `legacy:components/StepButtons.js:3689`
  (`allowed_guests: totalAllowedGuests`).
- **`user_id` is `text`, not `uuid`** on `events`, `invited_guests`,
  `user_settings` — and there is **no FK to `auth.users`** on these tables.
  Evidence: `legacy:pages/api/auth/login.js:81-85` compares `events.user_id`
  to a normalized email string; auth-map §9 confirms email-as-identity fallback.
  This resolves §11 "whether historical `user_id` values include emails": yes,
  they can.
- **`invited_guests` has NO `special_meals`, `hall_name`, `hall_address`
  columns.** `special_meals` is only written to the dead `event_rsvps` path
  (`legacy:StepButtons.js:10563`) and otherwise derived in
  `legacy:lib/guestStats.js`; `hall_name`/`hall_address` resolve from
  `event_details` (`legacy:pages/[eventId]/[guestId].js`), never written to the
  guest row.
- **`invited_guests.table_number` is `text`**, not integer — legacy sorts it
  with `parseFloat` + Hebrew `localeCompare` (`legacy:lib/guestStats.js`) and
  inserts `.toString().trim()` (`legacy:StepButtons.js:2413`).
- **`user_settings` columns are `user_id` (PK, text), `plan_code`,
  `addon_balance` (int, default 0), `active_event_id` (uuid, no FK)**, plus
  `created_at`/`updated_at`. `event_wizard_started` is added by increment
  `20260618120000`, not in the baseline. This resolves §11 "exact
  `user_settings` columns". Evidence: upsert/select
  `legacy:StepButtons.js:1340-1345`, `:1415`, `:3663-3673`.
- **`transactions` includes `user_id` (uuid, FK `auth.users`), `event_id`
  (uuid, FK `events`), and `updated_at`** — present in
  `legacy:supabase-transactions-table.sql` but omitted from §5's field list.
  Note the identity inconsistency: `transactions.user_id` is uuid+FK whereas
  the other tables use text; kept verbatim from the authoritative legacy file
  (the notify callback never sets it, so the FK is never exercised).
- **`events.status` and `invited_guests.status` have no CHECK constraint** in
  the baseline (legacy stores placeholders / tests for null). The only CHECK is
  on `invited_guests.invitation_channel`, added by increment `20260613103000`.
- **RLS is least-privilege and defined in the baseline.** Owner-only CRUD on
  `events`/`user_settings`; parent-event-owner CRUD on `invited_guests`;
  `public.users` is service-role-only (RLS on, zero policies). This partially
  resolves §11 "RLS policies" and "current Storage bucket policies" — the
  baseline now defines them; whether they match an existing production instance
  still requires production access to confirm.
- **Storage `invites` bucket is public**, created by the baseline with a public
  read policy for anon + authenticated and authenticated-only write policies.
  Evidence: `getPublicUrl` calls in `legacy:lib/fetchGuestRsvp.js:53`,
  `legacy:pages/rsvp.js:68`.
- **RPCs:** `email_exists(p_email)` is defined in the baseline (checks both
  `auth.users` and the `public.users` fallback; `SECURITY DEFINER`; granted to
  anon). `increment_event_messages_sent(p_event_id, p_delta)` is defined by
  increment `20260224100000`, not the baseline.

### `event_rsvps` — not reconstructed

The only reference is a best-effort try/catch insert labelled "optional"
(`legacy:StepButtons.js:10558`) with `event_type, adults, children,
special_meals` and no `event_id`; nothing reads it. It is intentionally not
created (documented as a comment NOTE in the baseline for reversibility).

### Still genuinely unverified (needs production access)

- Whether the baseline's reconstructed schema byte-for-byte matches a live
  production instance (there is no live database available in this project).
- Whether `public.users` is synchronized with `auth.users` or is purely a
  legacy fallback (§4 remains open — the baseline reconstructs only `id` and
  `email`, the sole referenced columns).
- `event_details` is intentionally schemaless (`jsonb`); its key set in §1 is a
  behavioral observation, not an enforced schema.

## Interim event-details validation (2026-10-18)

Creation dialogs limit every text input to 255 characters and reject oversized restored values on submit. Required fields are brideName/groomName for wedding, Hina and engagement; boyName/girlName for bar/bat mitzvah; birthdayName; businessName; hostName; and babyParents for brit/brita (labelled mother's name; storage key retained for compatibility). Other parent fields remain optional.

These are application rules, not confirmed live database constraints. Repository migrations define event_details as nullable jsonb, with no per-key length or NOT NULL checks. The events primary key id is non-null; messages_sent_count and additional_packages are non-null with defaults of 0. No varchar limit is defined for event details. Live database metadata was unavailable during this check.

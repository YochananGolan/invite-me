# Handover — standing up Supabase + Vercel and swapping credentials

This explains how the **owner** stands up the project on their own accounts now,
and how the **client** later swaps in their own credentials. Migrating to the
client's accounts means two things only: **run the migrations on the new
Supabase project** and **set the env values**. There are **no code changes**.

No real secret values appear in this document. All names below are placeholders
you fill with values from your own Supabase/Vercel dashboards.

## 1. Env variables the client must change at handover

These are the only values that change when moving from the owner's accounts to
the client's accounts. Names come from `.env.example` (set them in Vercel's
Environment Variables, not in committed files):

| Variable                        | Where it comes from                                                         | Exposed to browser? |
| ------------------------------- | --------------------------------------------------------------------------- | ------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | New Supabase project → Project Settings → API → Project URL                 | Yes                 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | New Supabase project → Project Settings → API → `anon` public key           | Yes                 |
| `SUPABASE_SERVICE_ROLE_KEY`     | New Supabase project → Project Settings → API → `service_role` key (SECRET) | No — server only    |
| `NEXT_PUBLIC_APP_URL`           | The deployed site URL (used to build invite/guest links)                    | Yes                 |

`NEXT_PUBLIC_API_BASE_URL` normally stays **empty** (same-origin). The backend
API routes live in this same Next app, so only set it if you split the backend
onto a separate origin.

Provider secrets (WhatsApp/GreenAPI, Tranzila, SMS, SMTP, `CRON_SECRET`) are
separate from the Supabase swap. The client replaces those with their own
provider accounts the same way — by name, in Vercel env settings — but they are
not part of the database bring-up.

Before client delivery, follow the mandatory test-mode shutdown in
`docs/owner-handover-checklist.md`: use fresh env from `.env.example`, keep all
provider test/demo flags false, and rebuild. Do not copy the developer stand's
test flags, development-project binding or simulated payment data to the client.

## 2. Stand up a fresh Supabase project

1. Create a new Supabase project (owner's account now; client's account later).
2. Apply the migrations in `supabase/migrations/` **in timestamp order**. The
   baseline runs first:
   - `20260101000000_baseline.sql` — tables, types, defaults, PKs, FKs,
     indexes, the `email_exists` RPC, the `invites` storage bucket, RLS enable
     and policies.
   - Then the 7 increments in order (they add `messages_sent_count`,
     `reminder_sent_at`, the `increment_event_messages_sent` RPC,
     `additional_packages`, WhatsApp group metadata, `invitation_channel`,
     `event_wizard_started`).

   Apply with the Supabase CLI (`supabase db push`) or by pasting each file into
   the Supabase SQL editor top-to-bottom.

3. The `invites` storage bucket is created by the baseline migration and is
   **public** (invitation assets resolve via public URLs). No manual bucket
   setup is needed.

## 3. Deploy on Vercel

1. Connect the repo and deploy the single-root Next app.
2. Set the env variables from section 1 (plus provider secrets as needed) in the
   Vercel project's Environment Variables.
3. Redeploy so the new values take effect.

## 4. The "client swaps keys later" model

The owner builds on their own Supabase + Vercel accounts now. At handover the
client:

1. Creates their own Supabase project and runs the same migrations (section 2).
2. Creates their own Vercel project (or takes over the existing one).
3. Replaces the four Supabase/app env values above (and provider secrets) with
   their own.

That is the entire migration. The application code is unchanged — it reads
everything from env.

## 5. Identity-model caveat (important for data migration)

`events.user_id`, `invited_guests.user_id`, and `user_settings.user_id` are
**`text`**, not `uuid` with a foreign key to `auth.users`. The legacy app can
use a normalized **email** as the user id when a Supabase UUID is unavailable
(legacy login compares `events.user_id` to an email string). If you migrate
legacy data into the new project, email-form ids are preserved as-is. Do not
convert these columns to `uuid` — it would reject legacy rows.

## 6. Known gaps / NOTES (mirrors the SQL NOTE comments)

Each item below is also commented at its source in
`supabase/migrations/20260101000000_baseline.sql`:

- **`user_id` is `text`, no `auth.users` FK** on `events`, `invited_guests`,
  `user_settings` — to preserve the legacy UUID-or-email identity model.
- **`transactions.user_id` is `uuid` with an `auth.users` FK** (kept verbatim
  from the authoritative legacy `supabase-transactions-table.sql`). This is
  inconsistent with the `text` model elsewhere, but the Tranzila notify callback
  never sets `user_id`/`event_id`, so the FK is never exercised. The notify
  route should write via the **service-role** key (service-role bypasses RLS).
- **`public.users` is service-role-only** — RLS enabled with zero policies, so
  only service-role APIs read it. Its canonical status (synced with
  `auth.users`?) is unverified.
- **Omitted on purpose:** the `event_rsvps` table (dead/optional best-effort
  insert, never read) and the `invited_guests` columns `special_meals`,
  `hall_name`, `hall_address` (never written to that table in legacy; they live
  in `event_details` or are derived).
- **`invited_guests.updated_at`** is maintained by a `BEFORE UPDATE` trigger
  because legacy relies on it for dedupe recency but never writes it manually.
- **No blanket anon SELECT** on `events` or `invited_guests`. The public RSVP
  page (`/[eventId]/[guestId]`) is served by the service-role API
  (`pages/api/guest-rsvp.js`), which bypasses RLS. The anon role can only
  execute `email_exists` and read the public `invites` storage bucket.

-- ==========================================================================
-- BASELINE MIGRATION — Meet-M schema reconstructed 1:1 from legacy code
-- ==========================================================================
--
-- Purpose: Reconstruct the complete pre-increment schema for a FRESH
--   self-hosted Supabase project. After this file applies, the 7 existing
--   incremental migrations run cleanly on top:
--
--   1. 20260222000000_add_messages_sent_count.sql
--   2. 20260222100000_add_reminder_sent_at.sql
--   3. 20260224100000_increment_messages_sent_atomic.sql
--   4. 20260224121000_add_additional_packages.sql
--   5. 20260426133000_add_whatsapp_group_metadata.sql
--   6. 20260613103000_add_invitation_channel_to_guests.sql
--   7. 20260618120000_add_event_wizard_started_to_user_settings.sql
--
-- Contract: this file defines the schema BEFORE the increments. Columns and
--   functions owned by increments (messages_sent_count, reminder_sent_at,
--   additional_packages, whatsapp_group_*, invitation_channel,
--   event_wizard_started, increment_event_messages_sent RPC) are intentionally
--   ABSENT here.
--
-- Source: legacy code in YochananGolan/invite-me (reads/writes/RPCs/storage
--   calls) cross-referenced with the root SQL files and 7 incremental
--   migrations. Every column cites the legacy evidence below.
--
-- ==========================================================================

-- Enable pgcrypto for gen_random_uuid() — legacy:supabase-transactions-table.sql
-- relies on gen_random_uuid() for UUID defaults.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ==========================================================================
-- SHARED TRIGGER FUNCTION: handle_updated_at()
-- ==========================================================================
-- Source: legacy:supabase-transactions-table.sql (verbatim structure).
-- Defined once here and reused for transactions, invited_guests, user_settings.
-- NOTE: SET search_path = public pins the function's schema resolution.
-- Without it, Supabase's database linter flags handle_updated_at as having a
-- role-mutable search_path (lint 0011). The function only touches NEW, so this
-- is pure hardening with no behavior change.
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ==========================================================================
-- TABLE: public.events
-- ==========================================================================
-- Central event record. Baseline columns only; 6 increment-owned columns
-- (messages_sent_count, reminder_sent_at, additional_packages,
-- whatsapp_group_id, whatsapp_group_invite_link, whatsapp_group_name)
-- are added by their respective migrations and MUST NOT appear here.
--
-- NOTE: user_id is TEXT, not UUID with an auth.users FK.
--   Legacy login (legacy:pages/api/auth/login.js:81-85) queries
--   events.select('user_id').eq('user_id', normalizedEmail) — i.e. user_id
--   is compared to an email string. The auth-map (docs/auth-map.md §9)
--   confirms user identity can be a normalized email when a Supabase UUID
--   is unavailable. A uuid column with an auth.users FK could not hold an
--   email and would reject legacy rows.
CREATE TABLE IF NOT EXISTS public.events (
  -- PK: read as .select('id'), FK target throughout.
  -- Evidence: legacy:components/StepButtons.js:3702 .insert(payload).select('id').single()
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Owner identity. TEXT to preserve legacy UUID-or-email model (see NOTE above).
  -- Evidence: insert legacy:StepButtons.js:3692; select legacy:pages/api/auth/login.js:81
  user_id     text,

  -- Event type string (Hebrew).
  -- Evidence: insert legacy:StepButtons.js:3691; select legacy:pages/_app.js:155
  event_type  text,

  -- Flexible JSON metadata (parsed as string-or-object in legacy).
  -- Evidence: legacy:lib/fetchGuestRsvp.js:30-45; write legacy:StepButtons.js:7232
  event_details jsonb,

  -- Storage path for the invitation asset within the 'invites' bucket.
  -- Evidence: insert legacy:StepButtons.js:3690; select legacy:lib/fetchGuestRsvp.js:30
  invitation_path text,

  -- Total allowed guests for quota/plan enforcement.
  -- Evidence: insert legacy:StepButtons.js:3689 (allowed_guests: totalAllowedGuests)
  -- NOTE: present in legacy usage but was absent from the original data-model.md map.
  allowed_guests integer,

  -- Selected pricing plan code.
  -- Evidence: insert legacy:StepButtons.js:3693; update legacy:StepButtons.js:5734
  selected_plan text,

  -- Lifecycle status: active | draft | archived (also nullable in legacy).
  -- Evidence: insert sets 'active' (legacy:StepButtons.js:3694);
  --   filtered .in('status', ['draft','active']) (legacy:pages/api/send-reminders.js);
  --   .or('status.neq.archived,status.is.null') (legacy:StepButtons.js:2401)
  -- NOTE: no CHECK constraint — legacy also stores placeholder values and tests
  --   for null, so keep nullable and unconstrained.
  status      text        DEFAULT 'active',

  -- Creation timestamp for ordering.
  -- Evidence: .order('created_at', ...) (legacy:StepButtons.js:2399);
  --   selected legacy:pages/_app.js:155
  created_at  timestamptz DEFAULT now()
);

-- Indexes: ownership queries always filter .eq('user_id', ...) and
-- lifecycle/reminder queries filter by status.
CREATE INDEX IF NOT EXISTS idx_events_user_id ON public.events(user_id);
CREATE INDEX IF NOT EXISTS idx_events_status  ON public.events(status);

-- ==========================================================================
-- TABLE: public.invited_guests
-- ==========================================================================
-- Guest records per event. Baseline columns only; invitation_channel is added
-- by migration 20260613103000 and MUST NOT appear here.
--
-- NOTE: special_meals, hall_name, hall_address are intentionally OMITTED.
--   special_meals is only written to event_rsvps (legacy:StepButtons.js:10563),
--   never to invited_guests. hall_name/hall_address are read with optional
--   chaining from event_details (legacy:pages/[eventId]/[guestId].js) — never
--   written to invited_guests.
CREATE TABLE IF NOT EXISTS public.invited_guests (
  -- PK: used in invite links ${eventId}/${guest.id} and .eq('id', guestId).
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),

  -- FK to events. ON DELETE CASCADE because legacy explicitly bulk-deletes
  -- guests by event_id when removing an event (legacy:StepButtons.js:5304).
  -- Evidence: insert payloads legacy:StepButtons.js:2405-2414, :2555-2566, :4705-4717
  event_id    uuid        NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,

  -- Owner identity (same text model as events — see events NOTE).
  -- Evidence: insert legacy:StepButtons.js:2406 (user.id)
  user_id     text,

  -- Contact details.
  -- Evidence: insert legacy:StepButtons.js:2408-2410; select legacy:send-reminders.js:156
  first_name  text,
  last_name   text,
  phone       text,

  -- Email (nullable; inserted as null in legacy).
  -- Evidence: insert legacy:StepButtons.js:2411
  email       text,

  -- Headcount columns.
  -- Evidence: insert legacy:StepButtons.js:2410 (total_guests: 1);
  --   RSVP update legacy:pages/api/guest-rsvp.js:74-75;
  --   aggregated in legacy:lib/guestStats.js
  total_guests integer   DEFAULT 1,
  adults       integer   DEFAULT 0,
  children     integer   DEFAULT 0,

  -- Meal preference columns (all integer default 0).
  -- Evidence: RSVP update payload legacy:pages/api/guest-rsvp.js:76-85;
  --   summed in legacy:lib/guestStats.js:150-160
  veg_adults       integer DEFAULT 0,
  veg_children     integer DEFAULT 0,
  vegan_adults     integer DEFAULT 0,
  vegan_children   integer DEFAULT 0,
  glatt_adults     integer DEFAULT 0,
  glatt_children   integer DEFAULT 0,
  celiac_adults    integer DEFAULT 0,
  celiac_children  integer DEFAULT 0,
  allergy_adults   integer DEFAULT 0,
  allergy_children integer DEFAULT 0,

  -- Free-text allergy note.
  -- Evidence: RSVP update legacy:pages/api/guest-rsvp.js:86
  allergy_note text,

  -- Table assignment (text, not integer — legacy uses parseFloat + Hebrew localeCompare).
  -- Evidence: insert legacy:StepButtons.js:2413 (.toString().trim());
  --   grouped/sorted in legacy:lib/guestStats.js
  table_number text,

  -- RSVP status: pending | approved | rejected.
  -- Evidence: insert legacy:StepButtons.js:2414; RSVP update legacy:guest-rsvp.js:63;
  --   bucketed in legacy:lib/rsvpLabels.js
  -- NOTE: no CHECK constraint — the invitation_channel increment adds its own
  --   CHECK later on invitation_channel, but status itself is never constrained
  --   in legacy.
  status      text        DEFAULT 'pending',

  -- Timestamps.
  -- Evidence: both read for dedupe recency in legacy:lib/guestStats.js:17
  created_at  timestamptz DEFAULT now(),
  updated_at  timestamptz DEFAULT now()
);

-- Indexes: every guest query filters .eq('event_id', ...) and
-- legacy:supabase-counts.sql groups by user_id.
CREATE INDEX IF NOT EXISTS idx_invited_guests_event_id ON public.invited_guests(event_id);
CREATE INDEX IF NOT EXISTS idx_invited_guests_user_id  ON public.invited_guests(user_id);

-- updated_at trigger: legacy:lib/guestStats.js relies on updated_at for
-- recency/dedupe but legacy never writes it manually. A BEFORE UPDATE trigger
-- keeps it accurate, matching the pattern from legacy:supabase-transactions-table.sql.
CREATE TRIGGER set_invited_guests_updated_at
  BEFORE UPDATE ON public.invited_guests
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- ==========================================================================
-- TABLE: public.user_settings
-- ==========================================================================
-- Per-user settings/state. Baseline columns only; event_wizard_started is
-- added by migration 20260618120000 and MUST NOT appear here.
--
-- NOTE: user_id is TEXT + PK (not uuid FK) for the same identity reason as
--   events (see events NOTE). PK provides the unique constraint that
--   legacy upsert (onConflict: 'user_id') requires.
-- Evidence: legacy:StepButtons.js:1340 .upsert(..., { onConflict: 'user_id' })
CREATE TABLE IF NOT EXISTS public.user_settings (
  -- PK and onConflict target.
  user_id     text        PRIMARY KEY,

  -- Plan code for the user.
  -- Evidence: upsert legacy:StepButtons.js:1343; select legacy:StepButtons.js:1415
  plan_code   text,

  -- Addon balance (number of remaining addon messages).
  -- Evidence: upsert legacy:StepButtons.js:1344; select legacy:StepButtons.js:1415
  addon_balance integer   NOT NULL DEFAULT 0,

  -- Pointer to the user's currently active event.
  -- Evidence: upsert legacy:StepButtons.js:3667; select legacy:StepButtons.js:1415
  -- NOTE: no FK to events — legacy tolerates missing events and never enforces
  --   referential integrity on this column. Keep it bare uuid to avoid breaking
  --   rows whose event was deleted.
  active_event_id uuid,

  -- Timestamps — added for parity/debuggability; legacy neither reads nor writes
  -- them, so they are safe additions.
  -- NOTE: timestamps are a convention addition; no legacy read/write evidence.
  created_at  timestamptz DEFAULT now(),
  updated_at  timestamptz DEFAULT now()
);

-- updated_at trigger (same pattern as invited_guests).
CREATE TRIGGER set_user_settings_updated_at
  BEFORE UPDATE ON public.user_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- ==========================================================================
-- TABLE: public.users (legacy fallback lookup)
-- ==========================================================================
-- NOTE: This table's canonical status is unverified (docs/data-model.md §4).
--   It is a legacy fallback lookup table that may or may not be synchronized
--   with auth.users. Only id and email are ever referenced in code.
-- Evidence: legacy:pages/api/check-email.js:63-67 and legacy:pages/api/auth/login.js:71-75
--   .from('users').select('id, email').eq('email', normalizedEmail).maybeSingle()
CREATE TABLE IF NOT EXISTS public.users (
  id    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text
);

-- Unique index on lower(email) — legacy normalizes to lowercase before lookup.
-- Evidence: normalizedEmail = email.trim().toLowerCase()
--   (legacy:pages/api/auth/login.js, legacy:pages/api/check-email.js)
CREATE UNIQUE INDEX IF NOT EXISTS users_email_key ON public.users (lower(email));

-- ==========================================================================
-- TABLE: public.transactions
-- ==========================================================================
-- Reconciled from legacy:supabase-transactions-table.sql (verbatim structure).
--
-- NOTE: transactions.user_id is UUID with auth.users FK — this CONFLICTS with
--   the TEXT identity model used by events/invited_guests (see events NOTE).
--   The Tranzila notify callback (legacy:pages/api/tranzila/notify.js:45-60)
--   does NOT set user_id or event_id at all, so the FK is never exercised by
--   that code path. We keep the legacy file's definition as-is (uuid + FK,
--   ON DELETE SET NULL) because it is an authoritative committed SQL file and
--   the nullable FK is harmless when unset.
--
-- NOTE: status default 'pending' per the legacy file, even though the only
--   writer sets 'success' or 'failed'.
CREATE TABLE IF NOT EXISTS public.transactions (
  id                uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           uuid        REFERENCES auth.users(id) ON DELETE SET NULL,
  event_id          uuid        REFERENCES public.events(id) ON DELETE SET NULL,

  -- Tranzila transaction details
  confirmation_code text,
  response_code     text,
  amount            decimal(10, 2),
  currency          text        DEFAULT '1',  -- 1=NIS, 2=USD, etc.
  transaction_type  text,       -- A=Standard, V=Verification, etc.
  transaction_index text,
  token             text,       -- Tranzila token for future charges

  -- Card details (partial, for reference only)
  last_4_digits     text,
  card_expiry       text,
  credit_type       text,

  -- Additional info
  description       text,
  status            text        DEFAULT 'pending',  -- pending, success, failed
  transaction_data  jsonb,      -- Store full Tranzila response

  -- Metadata
  created_at        timestamptz DEFAULT now(),
  updated_at        timestamptz DEFAULT now()
);

-- Indexes — from legacy:supabase-transactions-table.sql
CREATE INDEX IF NOT EXISTS idx_transactions_user_id            ON public.transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_event_id           ON public.transactions(event_id);
CREATE INDEX IF NOT EXISTS idx_transactions_confirmation_code  ON public.transactions(confirmation_code);
CREATE INDEX IF NOT EXISTS idx_transactions_status             ON public.transactions(status);
CREATE INDEX IF NOT EXISTS idx_transactions_created_at         ON public.transactions(created_at DESC);

-- updated_at trigger — from legacy:supabase-transactions-table.sql
CREATE TRIGGER set_transactions_updated_at
  BEFORE UPDATE ON public.transactions
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- Grants — from legacy:supabase-transactions-table.sql
GRANT SELECT, INSERT ON public.transactions TO authenticated;
GRANT ALL ON public.transactions TO service_role;

COMMENT ON TABLE public.transactions IS 'Stores payment transaction records from Tranzila';
COMMENT ON COLUMN public.transactions.confirmation_code IS 'Tranzila confirmation code for successful transactions';
COMMENT ON COLUMN public.transactions.response_code IS 'Tranzila response code (000 = success)';
COMMENT ON COLUMN public.transactions.amount IS 'Transaction amount in the specified currency';
COMMENT ON COLUMN public.transactions.token IS 'Tranzila token for recurring/future charges';
COMMENT ON COLUMN public.transactions.transaction_data IS 'Full JSON response from Tranzila for reference';

-- ==========================================================================
-- RPC: public.email_exists(p_email text)
-- ==========================================================================
-- Checks both auth.users and the legacy public.users fallback table because
-- legacy APIs fall back to public.users when the Admin API misses.
--
-- SECURITY DEFINER so the anon caller can read auth.users.
--
-- Evidence:
--   legacy:pages/api/auth/check-email.js:54,87 — .rpc('email_exists', { p_email: normalizedEmail })
--   legacy:pages/api/auth/login.js:65,144 — same call
--   Called by BOTH service-role AND anon clients (check-email anon fallback at :87).
CREATE OR REPLACE FUNCTION public.email_exists(p_email text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    EXISTS(SELECT 1 FROM auth.users u WHERE lower(u.email) = lower(p_email))
    OR
    EXISTS(SELECT 1 FROM public.users pu WHERE lower(pu.email) = lower(p_email));
$$;

-- Anon must be able to execute this (legacy:check-email.js anon fallback at :87).
GRANT EXECUTE ON FUNCTION public.email_exists(text) TO anon, authenticated, service_role;

-- ==========================================================================
-- NOTE: increment_event_messages_sent is intentionally ABSENT
-- ==========================================================================
-- public.increment_event_messages_sent(p_event_id uuid, p_delta int) is NOT
-- created here. It is defined by migration 20260224100000, which also depends
-- on events.messages_sent_count (added by 20260222000000). Both are
-- post-baseline.
--
-- Call sites for reference:
--   legacy:lib/sendEventWhatsAppInvites.js:418
--   legacy:pages/api/send-sms.js:28

-- ==========================================================================
-- NOTE: event_rsvps table is intentionally NOT created
-- ==========================================================================
-- The only reference is a best-effort, wrapped-in-try/catch insert labelled
-- "save to Supabase (optional)" (legacy:StepButtons.js:10558) with columns
-- event_type, adults, children, special_meals and no event_id. Nothing ever
-- reads it. YAGNI — documented here for reversibility:
--
-- Absent columns: event_type text, adults int, children int, special_meals jsonb
-- No event_id, no PK structure observed.

-- ==========================================================================
-- STORAGE: invites bucket (public)
-- ==========================================================================
-- Evidence: legacy:lib/fetchGuestRsvp.js:53 and legacy:pages/rsvp.js:68 call
--   supabase.storage.from('invites').getPublicUrl(...) — a PUBLIC bucket
--   (public URLs resolve without auth).
INSERT INTO storage.buckets (id, name, public)
VALUES ('invites', 'invites', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies on storage.objects for the 'invites' bucket.

-- Public read: public URLs require anon SELECT on the bucket's objects.
DROP POLICY IF EXISTS "invites public read" ON storage.objects;
CREATE POLICY "invites public read"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'invites');

-- Authenticated upload.
-- Evidence: legacy uploads via authenticated browser session when saving a
-- design (invitation_path set during event save).
DROP POLICY IF EXISTS "invites authenticated insert" ON storage.objects;
CREATE POLICY "invites authenticated insert"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'invites');

-- Authenticated update.
DROP POLICY IF EXISTS "invites authenticated update" ON storage.objects;
CREATE POLICY "invites authenticated update"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'invites');

-- Authenticated delete.
DROP POLICY IF EXISTS "invites authenticated delete" ON storage.objects;
CREATE POLICY "invites authenticated delete"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'invites');

-- NOTE: service-role bypasses RLS regardless. We do not restrict writes by
-- object owner because legacy does not record an uploader per object.

-- ==========================================================================
-- ROW LEVEL SECURITY
-- ==========================================================================
-- Principle: least-privilege. A user reads/writes only their own events and
-- the guests of their own events. The public anon role has NO SELECT on
-- events or invited_guests — the public RSVP flow is served by the
-- service-role API in pages/api/guest-rsvp.js (which bypasses RLS entirely).
-- The anon role's only grant is EXECUTE on email_exists (above) and SELECT
-- on the invites storage bucket.

-- ---------- events ----------
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;

-- Owner can read their own events.
-- Satisfies: legacy:StepButtons.js:2399 .select(...).eq('user_id', user.id)
DROP POLICY IF EXISTS "events owner select" ON public.events;
CREATE POLICY "events owner select"
  ON public.events
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid()::text);

-- Owner can create events.
-- Satisfies: legacy:StepButtons.js:3690-3694 .insert(payload)
DROP POLICY IF EXISTS "events owner insert" ON public.events;
CREATE POLICY "events owner insert"
  ON public.events
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid()::text);

-- Owner can update their own events.
-- Satisfies: legacy:StepButtons.js:5734,7232 .update(...).eq('id', ...)
DROP POLICY IF EXISTS "events owner update" ON public.events;
CREATE POLICY "events owner update"
  ON public.events
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid()::text)
  WITH CHECK (user_id = auth.uid()::text);

-- Owner can delete their own events.
-- Satisfies: legacy:StepButtons.js:5300 .delete().eq('id', ...)
DROP POLICY IF EXISTS "events owner delete" ON public.events;
CREATE POLICY "events owner delete"
  ON public.events
  FOR DELETE
  TO authenticated
  USING (user_id = auth.uid()::text);

-- EXPLICITLY: no anon policy on events. Public RSVP uses service-role
-- (legacy:pages/api/guest-rsvp.js).

-- ---------- invited_guests ----------
ALTER TABLE public.invited_guests ENABLE ROW LEVEL SECURITY;

-- Owner of the parent event can read guests.
-- Satisfies: legacy:StepButtons.js .select(...).eq('event_id', ...)
DROP POLICY IF EXISTS "guests owner select" ON public.invited_guests;
CREATE POLICY "guests owner select"
  ON public.invited_guests
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = invited_guests.event_id
        AND e.user_id = auth.uid()::text
    )
  );

-- Owner can insert guests for their own events.
-- Satisfies: legacy:StepButtons.js:2405-2414 .insert(payload)
DROP POLICY IF EXISTS "guests owner insert" ON public.invited_guests;
CREATE POLICY "guests owner insert"
  ON public.invited_guests
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = invited_guests.event_id
        AND e.user_id = auth.uid()::text
    )
  );

-- Owner can update guests of their own events.
-- Satisfies: guest data edits and RSVP overrides by the event owner.
DROP POLICY IF EXISTS "guests owner update" ON public.invited_guests;
CREATE POLICY "guests owner update"
  ON public.invited_guests
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = invited_guests.event_id
        AND e.user_id = auth.uid()::text
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = invited_guests.event_id
        AND e.user_id = auth.uid()::text
    )
  );

-- Owner can delete guests of their own events.
-- Satisfies: legacy:StepButtons.js:5304 .delete().eq('event_id', ...)
DROP POLICY IF EXISTS "guests owner delete" ON public.invited_guests;
CREATE POLICY "guests owner delete"
  ON public.invited_guests
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = invited_guests.event_id
        AND e.user_id = auth.uid()::text
    )
  );

-- EXPLICITLY: no anon policy on invited_guests. Public RSVP read/write
-- runs through service-role (legacy:pages/api/guest-rsvp.js).

-- ---------- user_settings ----------
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;

-- User can manage only their own settings row.
-- Satisfies: legacy:StepButtons.js:1340 .upsert(..., { onConflict: 'user_id' })
DROP POLICY IF EXISTS "user_settings owner select" ON public.user_settings;
CREATE POLICY "user_settings owner select"
  ON public.user_settings
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid()::text);

DROP POLICY IF EXISTS "user_settings owner insert" ON public.user_settings;
CREATE POLICY "user_settings owner insert"
  ON public.user_settings
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid()::text);

DROP POLICY IF EXISTS "user_settings owner update" ON public.user_settings;
CREATE POLICY "user_settings owner update"
  ON public.user_settings
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid()::text)
  WITH CHECK (user_id = auth.uid()::text);

DROP POLICY IF EXISTS "user_settings owner delete" ON public.user_settings;
CREATE POLICY "user_settings owner delete"
  ON public.user_settings
  FOR DELETE
  TO authenticated
  USING (user_id = auth.uid()::text);

-- ---------- users (legacy fallback) ----------
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- NOTE: RLS enabled, ZERO policies = deny all to non-service roles.
-- The only readers are service-role APIs (legacy:check-email.js, login.js
-- read via supabaseAdmin i.e. service-role). If a genuine anon select on
-- public.users is later proven necessary, add a narrow policy then.

-- ---------- transactions ----------
-- RLS policies reconciled from legacy:supabase-transactions-table.sql.
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

-- Users can view their own transactions.
-- Source: legacy:supabase-transactions-table.sql
DROP POLICY IF EXISTS "Users can view own transactions" ON public.transactions;
CREATE POLICY "Users can view own transactions"
  ON public.transactions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Users can insert their own transactions.
-- Source: legacy:supabase-transactions-table.sql
-- NOTE: the only actual writer (Tranzila notify callback) uses service-role
-- with no session and no user_id set, so this policy is effectively unused.
-- Kept for legacy file parity.
DROP POLICY IF EXISTS "Users can insert own transactions" ON public.transactions;
CREATE POLICY "Users can insert own transactions"
  ON public.transactions
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Service role can insert transactions (for API callbacks).
-- Source: legacy:supabase-transactions-table.sql
-- NOTE: service_role bypasses RLS entirely, so this policy is technically
-- redundant but kept for documentary parity with the legacy file.
DROP POLICY IF EXISTS "Service role can insert transactions" ON public.transactions;
CREATE POLICY "Service role can insert transactions"
  ON public.transactions
  FOR INSERT
  TO service_role
  WITH CHECK (true);

-- ==========================================================================
-- APPLY-ORDER RECONCILIATION against the 7 increments
-- ==========================================================================
-- This block proves that for each increment:
--   (a) the column(s)/function it ADDS are absent from this baseline, and
--   (b) the table/column it ASSUMES are present in this baseline.
--
-- 20260222000000_add_messages_sent_count.sql
--   ADDS: events.messages_sent_count     → ABSENT from baseline ✓
--   ASSUMES: events table                → PRESENT ✓
--
-- 20260222100000_add_reminder_sent_at.sql
--   ADDS: events.reminder_sent_at        → ABSENT from baseline ✓
--   ASSUMES: events table                → PRESENT ✓
--
-- 20260224100000_increment_messages_sent_atomic.sql
--   ADDS: function increment_event_messages_sent → ABSENT from baseline ✓
--   ASSUMES: events.messages_sent_count  → ADDED by prior increment (20260222000000) ✓
--
-- 20260224121000_add_additional_packages.sql
--   ADDS: events.additional_packages     → ABSENT from baseline ✓
--   ASSUMES: events table                → PRESENT ✓
--
-- 20260426133000_add_whatsapp_group_metadata.sql
--   ADDS: events.whatsapp_group_id, whatsapp_group_invite_link, whatsapp_group_name
--                                        → ABSENT from baseline ✓
--   ASSUMES: events table                → PRESENT ✓
--
-- 20260613103000_add_invitation_channel_to_guests.sql
--   ADDS: invited_guests.invitation_channel + CHECK → ABSENT from baseline ✓
--   ASSUMES: invited_guests table        → PRESENT ✓
--
-- 20260618120000_add_event_wizard_started_to_user_settings.sql
--   ADDS: user_settings.event_wizard_started → ABSENT from baseline ✓
--   ASSUMES: user_settings table         → PRESENT ✓
--
-- All increments use ADD COLUMN IF NOT EXISTS, so even an accidental overlap
-- would not error, but the baseline excludes them to keep the "schema BEFORE
-- increments" contract honest.

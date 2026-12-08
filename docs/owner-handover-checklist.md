# Owner handover checklist

The running, per-integration action list of every **external** thing the owner
(and later the client) must configure, reconnect, or re-key by hand at
deploy/handover. This is the "what do I click, and where" list.

- For standing up Supabase + Vercel and swapping env, see `docs/handover.md`.
- For what to request from the client, see `docs/access-requirements.md`.
- For long per-feature step-by-steps, this file links to the feature doc.

**Placeholders only — never commit real secret values.** All keys/secrets live
in the relevant dashboard or in Vercel Environment Variables, not in the repo.

Status legend: ☐ not done · ☑ done.

## Mandatory before client delivery: remove stand configuration

- ☐ Create client env from `.env.example`; do not copy the developer's `.env.local`
  or the public development stand's Vercel test settings.
- ☐ Set `PAYMENT_TEST_MODE=false`, `SMS_TEST_MODE=false`,
  `WHATSAPP_TEST_MODE=false`, and
  `NEXT_PUBLIC_LOCAL_PROVIDER_MOCKS=false`. Remove `PROVIDER_TEST_PROJECT_REF`.
- ☐ Build and deploy again with the client's Supabase and real provider keys.
  Test flags default off. The existing project binding fails closed if test flags
  from meet-m-dev are accidentally kept for a different Supabase project.
- ☐ Confirm the client UI has one normal payment button, no skip controls
  and no test-mode notice. Check server configuration too: hiding the UI alone
  is insufficient; simulated/jira checkout must be disabled server-side.
- ☐ Do not migrate developer test accounts, events or simulated payment records
  into the client's database. Test-marked payments are ignored with testing off.

The temporary chooser is isolated in
`src/components/development/test-package-checkout-button.tsx` and is lazy-loaded
only while payment testing is enabled. The old `/api/provider-test-modes` endpoint
has been removed; env booleans arrive with server-rendered page configuration.
Functional checks and actual payments still require explicit owner authorization.

## Supabase Auth

### ☑ Google OAuth (social login) — DONE on the owner's dev project

Needed by the Google sign-in button (`signInWithGoogle` → `/auth/callback`).
Without it the button starts the flow but Supabase rejects the provider and the
user never gets a session.

**Status (owner project `ngsrgiguwadwsbfsjrdf`):** configured and verified
end-to-end on 2026-10-07 — a real Google sign-in created `auth.users` +
`auth.identities` rows with `provider = google` and a live session. Google Cloud
OAuth client created (redirect URI → the Supabase callback), the Supabase Google
provider is enabled with the client id/secret, and the Site/Redirect URLs are set.

⚠️ **Still in Google "Testing" mode:** only accounts added as **Test users** in
Google Auth Platform → Audience can sign in. For real/public users the Google app
must be **Published** (Testing → Production) in Google Auth Platform. Do this
before launch (and again on the client's own Google project at handover).

**At client handover this must be redone on the client's own accounts** — a new
Google Cloud OAuth client (its redirect URI points at the CLIENT's Supabase
project ref) and the client's Supabase Google provider. See the client-facing
one-pager `docs/google-oauth-production-setup.pdf` (source: the "Production setup"
guide) and the summary below.

Full step-by-step: `docs/google-oauth-setup.md`. Summary:

1. **Google Cloud Console** → APIs & Services → Credentials → create an
   **OAuth 2.0 Client ID (Web application)**. Set the **Authorized redirect URI**
   to the Supabase callback: `https://<project-ref>.supabase.co/auth/v1/callback`
   (owner's current project ref: `ngsrgiguwadwsbfsjrdf`).
2. **Supabase Dashboard** → Authentication → Providers → **Google** → enable and
   paste the Google **Client ID** and **Client Secret**. (These live in the
   Supabase dashboard, NOT in app env.)
3. **Supabase Dashboard** → Authentication → **URL Configuration** → set the
   **Site URL** and add to **Redirect URLs**: `https://<app-domain>/**` and
   `http://localhost:3000/**` (local dev). The app redirects to
   `${origin}/auth/callback?next=/dashboard`, so that origin must be allowed.
4. **Vercel env**: set `NEXT_PUBLIC_APP_URL` to the deployed site URL (SSR
   fallback origin for building the `/auth/callback` redirect).

At client handover: repeat on the client's own Google Cloud + Supabase project
(new project ref ⇒ new Authorized redirect URI; new Site/Redirect URLs).

### ✖ Facebook OAuth (social login) — REMOVED, no owner action needed

Facebook sign-in was removed from the auth UI per an owner directive. The
Facebook provider was never enabled in Supabase, so there is nothing to disable
and no setup is required at handover. The `signInWithFacebook` store function
remains in the backend code but is unreachable from the UI (no button calls it).

Do not configure a Meta app or enable the Supabase Facebook provider. If Facebook
login is ever reinstated, restore the UI button and follow
`docs/facebook-oauth-setup.md`.

## App / Supabase env (see docs/handover.md §1 for the full table)

- ☐ `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY` — from the Supabase project API settings.
- ☐ `NEXT_PUBLIC_APP_URL` — the deployed site URL (also the OAuth redirect base).

## Provider integrations (set in Vercel env; secrets stay server-side)

These are tracked here as they are wired; see `.env.example` for exact names.

- ☐ WhatsApp — GreenAPI (`GREENAPI_*`) and Meta fallback (`META_WHATSAPP_*`).
- ☐ SMS — ActiveTrail (`ACTIVETRAIL_API_KEY`).
- ☐ Payments — Tranzila terminal name/password and public callback URLs. The active
  checkout uses the legacy success/failure/notify sequence. Success activates
  the package without waiting for Notify; there is no mandatory HMAC secret.
  The removed TRANZILA_NOTIFY_SECRET and TRANZILA_DEMO_MODE are inert.
- ☐ Email / SMTP (`EMAIL_*`, `CONTACT_TO`).
- ☐ Cron / webhooks (`CRON_SECRET`).

> Keep this list current: when a feature adds owner-side dashboard config (a new
> OAuth/social provider, SMS/OTP/payment/messaging provider, a Supabase Auth
> setting, a redirect URL, a cron secret, a new env var, or a domain
> dependency), add or amend its item here in the same change — with where, what,
> and why.

### ☐ Contact form delivery (public "צרו קשר" page)

Needed by the public contact page (`src/components/marketing/contact-page.tsx`,
route `/contact`). The form collects שם מלא / אמייל / תוכן הפניה, but **submissions
currently go nowhere** — there is no server handler or provider wired yet, so the
submit button is inert until this is configured.

- **Where:** your transactional-email / SMTP provider dashboard (e.g. Resend,
  SendGrid, Amazon SES, or any SMTP host) **and** Vercel → Project → Settings →
  Environment Variables.
- **What:** create a sending identity (verified sender domain/address) in the
  provider, then set the env vars the contact handler reads — placeholders:
  - `CONTACT_FORM_TO` — the inbox that receives contact submissions
    (e.g. `support@<your-domain>`).
  - `CONTACT_FORM_FROM` — the verified sender address the message is sent as.
  - `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASSWORD` **or** the provider
    API key (e.g. `RESEND_API_KEY`) — whichever your chosen provider uses. Secrets
    stay server-side in Vercel env, never in the repo.
- **Why:** without a provider + these vars, contact submissions are silently
  dropped — the visitor sees the form but no message is ever delivered.

At client handover: re-create the provider sender identity on the client's own
account and re-set these env vars with their values.

### ☑ Footer logo matches the approved Figma (not owner-config)

The shared footer (`src/components/landing/landing-footer.tsx`) now renders the
155px badge with the fine dashed ring, exported red M mark and blue Kaushan Script
wordmark from Figma node `754:10609`. Its three link groups follow the desktop
layout in node `754:10542`. The old placeholder logo is no longer used.

### ☐ Supabase Auth URL configuration — the "reconnect redirect URL" item

This is the one that bites on every domain change, so it is called out on its own.

- **Where:** Supabase Dashboard → Authentication → **URL Configuration**.
- **What:**
  - **Site URL** = the production app origin (currently `https://meet-m.vercel.app`;
    later the client's real domain).
  - **Redirect URLs** (allowlist) must include every origin that completes an auth
    flow (magic-link + OAuth). For EACH environment (production, local dev, and any
    Vercel preview pattern) add the origin AND the two concrete auth landing paths
    the app uses:
    - `https://<production-domain>/verify-email` — the email magic-link receiver
      (sign-in link **and** signup confirmation link both redirect here:
      `emailRedirectTo=${origin}/verify-email?type=...`).
    - `https://<production-domain>/auth/callback` — the OAuth (Google/Facebook)
      code-exchange landing.
    - A `https://<production-domain>/**` wildcard covers both at once; also add
      `http://localhost:3000/**` (the local dev-server port — `next dev` defaults
      to 3000 and the local `.env` sets `NEXT_PUBLIC_APP_URL=http://localhost:3000`;
      ports 3101/3102/3103/3105 are isolated Playwright-only ports, not the dev
      server) and the Vercel preview pattern.
- **Why:** Supabase refuses to redirect back to any origin/path not on this
  allowlist. Without `/verify-email` the email sign-in link and the signup
  confirmation link silently fail to land (the user never completes auth); without
  `/auth/callback` Google/Facebook OAuth cannot finish the code exchange.
- **On domain change / handover:** update Site URL + add the new domain's
  `/verify-email` and `/auth/callback` (or `/**`) here, or all logins break on the
  new domain. Also update `NEXT_PUBLIC_APP_URL` (above).

> **Note (email/magic-link and Facebook login removed from the UI):** per owner
> directives the email + magic-link sign-in/registration surfaces and the Facebook
> sign-in button were removed from the auth modal — the UI now offers only
> phone-OTP + Google. The backend email functions, the `/verify-email` route, and
> the `signInWithFacebook` store function stay in place but are unreachable from
> the UI, so the `/verify-email` redirect-URL allowlist entry above is retained
> only as a technical safeguard.

### ☐ Phone OTP (SMS login)

Needed by the phone number + SMS-code flow in the auth modal (`sendPhoneOtp` →
`verifyPhoneOtp`). The client code sends the number in E.164 (`+9725XXXXXXXX`)
and Supabase sends the SMS **through the SMS provider configured in the Supabase
dashboard**. Without a provider the "המשך" button returns an error and no code is
sent — exactly like a disabled OAuth provider.

> ⚠️ ActiveTrail (the broadcast-SMS provider already used for guest reminders) is
> NOT an OTP provider. Phone-OTP needs a dedicated SMS-OTP provider that Supabase
> supports (Twilio, MessageBird/Vonage, Textlocal, etc.).

Full step-by-step: `docs/phone-otp-setup.md`. Summary:

1. **Pick an SMS provider** Supabase supports and create an account + the sending
   credentials (e.g. Twilio Account SID + Auth Token + a Messaging Service SID or
   sender number).
2. **Supabase Dashboard** → Authentication → Providers → **Phone** → enable, choose
   the provider, and paste its credentials. (These live in the Supabase dashboard,
   NOT in app env.)
3. Set the **message template** and confirm the **country/region** is allowed for
   Israeli (+972) numbers.
4. **(Optional, for testing without real SMS)** Supabase → Authentication →
   Providers → Phone → **test OTP** lets you register a fixed test number + code so
   the flow can be exercised without a live SMS send.

No app env var is needed (the provider keys live in the Supabase dashboard, like
OAuth). At client handover: enable the Phone provider + paste SMS-provider
credentials on the client's own Supabase project.

**Status (owner project `ngsrgiguwadwsbfsjrdf`):** the phone-OTP flow is wired and
verified end-to-end using Supabase **Test OTP** (fixed test numbers + codes, no
real SMS, no provider cost) — a test number created an `auth.users` row with
`provider = phone` and a live session. A **real SMS provider is NOT yet
configured**, so live SMS to real phones does not work until one is set up.

Client-facing production guide: `docs/phone-otp-production-setup.pdf`.

#### ☐ SMS rate limits (REQUIRED before enabling a real provider)

**Do not enable a live SMS provider without setting rate limits first.** SMS costs
real money per message; without limits a scripted abuser (or a user mashing the
resend link) can run up the bill and burn the provider's deliverability.

- **Client-side guard (already in the app):** the resend link has a 60-second
  cooldown — one code per minute per session. This is UX-level only and cannot be
  trusted alone.
- **Server-side guard (owner must set):** Supabase Dashboard → Authentication →
  **Rate Limits** → set a conservative **SMS / OTP messages per hour** cap and the
  **minimum interval between OTP requests**. This is the authoritative backstop a
  client cannot bypass. Start low (e.g. a few OTP sends per hour per number) and
  raise only if real usage needs it.
- **Provider-side guard:** also set a spend cap / usage alert in the SMS provider
  dashboard (e.g. Twilio usage triggers) as a second ceiling.
- **Why:** without these, phone-OTP is an open money-drain — every "send code"
  click is a paid SMS.

## "At handover to the client" — ordered summary

When the project moves to the client's own accounts, in order:

1. Client creates their own **Supabase** project → run migrations
   (`docs/handover.md` §2) → copy its URL / anon / service keys.
2. Client creates/takes over the **Vercel** project → set env with the new Supabase
   values + `NEXT_PUBLIC_APP_URL` = their domain.
3. **Supabase Auth URL config** → set Site URL + Redirect URLs to the client's domain
   (+ localhost for their devs).
4. **Re-create provider accounts** (WhatsApp / SMS / Tranzila / SMTP / cron) and set
   those env vars by name.
5. **Google OAuth** → new Google OAuth client whose redirect URI points at the **new**
   Supabase project ref; paste client id/secret into the new project's Google provider;
   **Publish** the Google app (Testing → Production) so any user — not just Test users —
   can sign in. Full client-facing steps: `docs/google-oauth-production-setup.pdf`.
6. **Facebook OAuth** → REMOVED from the UI; no action. Do not create a Meta app
   or enable the Supabase Facebook provider (see the Facebook section above).
7. **Phone OTP** → enable the Phone provider on the new Supabase project and paste
   the SMS-provider (e.g. Twilio) credentials; confirm +972 is allowed; **set SMS
   rate limits (Supabase Authentication → Rate Limits) + a provider spend cap
   BEFORE going live** — never enable a real SMS provider without them. Full
   client-facing steps: `docs/phone-otp-production-setup.pdf`.
8. Point **DNS** at Vercel, redeploy, verify login end-to-end on the new domain.

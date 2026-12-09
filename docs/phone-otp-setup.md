# Phone OTP (SMS login) — owner setup

The phone-number + SMS-code sign-in is wired end-to-end in code: the auth modal
collects the number, the client normalizes it to E.164 (`+9725XXXXXXXX`) and
calls Supabase `signInWithOtp({ phone })` to send the code, then
`verifyOtp({ phone, token, type: 'sms' })` to establish the session. For a
**register**, the full name entered after verification is written to the user's
metadata (`full_name` / `first_name` / `last_name`), exactly like email sign-up.

For ActiveTrail delivery, see [the Send SMS Hook setup](activetrail-otp-setup.md).
The steps below apply to a built-in SMS provider configured in Supabase.

## 1. Create an SMS provider account

Pick a provider Supabase supports and get its sending credentials. For Twilio:

1. Create a Twilio account (<https://www.twilio.com/>).
2. Note the **Account SID** and **Auth Token**.
3. Create a **Messaging Service** (recommended) and note its **Messaging Service
   SID**, or buy/verify a sender phone number.
4. Make sure the account/geo permissions allow sending SMS to **Israel (+972)**
   numbers (Twilio: Messaging → Geo permissions).

## 2. Supabase Dashboard — enable the Phone provider

1. Open the project → **Authentication → Providers → Phone**.
2. **Enable** it and select your SMS provider (e.g. Twilio).
3. Paste the provider credentials from step 1 (for Twilio: Account SID, Auth
   Token, and the Messaging Service SID or sender number).
4. Set/adjust the **OTP message template** and the code **expiry** if desired.
5. Save.

## 3. Confirm region + the URL config already in place

- Ensure the provider allows **+972 (Israel)** destinations (step 1.4).
- No change to **Authentication → URL Configuration** is required for phone-OTP
  (there is no browser redirect — the code exchange is in-page), but the Site
  URL / Redirect URLs you set for email/OAuth should already be correct.

## 4. (Optional) Test without sending real SMS

Supabase supports a **test OTP** for phone: **Authentication → Providers → Phone
→ Test OTP** lets you register a fixed test phone number + code. Entering that
number in the modal and that code on the OTP screen completes the flow with no
real SMS send — useful for clicking through locally before the live provider is
billed.

## App env

None. The SMS-provider keys live in the Supabase dashboard (like the OAuth
provider secrets). The app only uses the existing
`NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

That's it. After steps 1–3 the phone flow is live: enter a number → receive an
SMS code → enter it → session created → `/dashboard`. For a register, the name
step then saves `full_name` to the user's metadata.

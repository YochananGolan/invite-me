# Google OAuth — owner setup

The Google sign-in button is wired end-to-end in code (browser action +
`/auth/callback` server route). To make it work in each environment you only
need to configure the Google provider in Google Cloud + Supabase and set one
app env var. **No code changes and no secrets in this repo.**

The Google **Client ID and Client Secret live in the Supabase Dashboard**
(Authentication → Providers → Google), NOT in app env. The app only needs the
existing `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` and
`NEXT_PUBLIC_APP_URL`.

## 1. Google Cloud Console — create the OAuth client

1. Go to <https://console.cloud.google.com/> → **APIs & Services → Credentials**.
2. If prompted, configure the **OAuth consent screen** (External; add the app
   name, support email, and your domain).
3. **Create Credentials → OAuth client ID → Application type: Web application**.
4. Under **Authorized redirect URIs** add the Supabase callback (this is
   Supabase's URL, not the app's):

   ```
   https://ngsrgiguwadwsbfsjrdf.supabase.co/auth/v1/callback
   ```

5. Create. Copy the **Client ID** and **Client Secret** for the next step.

## 2. Supabase Dashboard — enable the Google provider

1. Open the project → **Authentication → Providers → Google**.
2. **Enable** it and paste the **Client ID** and **Client Secret** from step 1.
3. Save.

## 3. Supabase Dashboard — URL configuration

**Authentication → URL Configuration**:

- **Site URL**: the production app origin, e.g. `https://meet-m.vercel.app`.
- **Redirect URLs** — add both so the app's own callback is allowed:

  ```
  https://meet-m.vercel.app/**
  http://localhost:3000/**
  ```

  (The app redirects the browser to `${origin}/auth/callback?next=/dashboard`;
  Supabase must allow that origin.)

## 4. App env

Set `NEXT_PUBLIC_APP_URL` in each environment's `.env` (it is the SSR fallback
origin for building the `/auth/callback` redirect):

```
NEXT_PUBLIC_APP_URL=https://meet-m.vercel.app   # http://localhost:3000 for local
```

That's it. After steps 1–4 the Google button starts the real flow: Google →
`https://ngsrgiguwadwsbfsjrdf.supabase.co/auth/v1/callback` → back to the app's
`/auth/callback`, which exchanges the code for a session and lands on
`/dashboard`.

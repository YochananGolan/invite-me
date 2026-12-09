# Facebook OAuth — owner setup

The Facebook sign-in button is wired end-to-end in code (browser action +
`/auth/callback` server route — the same provider-agnostic callback Google
uses). To make it work in each environment you only need to configure the
Facebook provider in Meta + Supabase and set one app env var. **No code changes
and no secrets in this repo.**

The Facebook **App ID and App Secret live in the Supabase Dashboard**
(Authentication → Providers → Facebook), NOT in app env. The app only needs the
existing `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` and
`NEXT_PUBLIC_APP_URL`.

## 1. Meta for Developers — create the app + Facebook Login

1. Go to <https://developers.facebook.com/> → **My Apps → Create App**.
2. Pick a use case that includes **Facebook Login** (e.g. "Authenticate and
   request data from users"), then add the app name and contact email.
3. In the app, add the **Facebook Login** product.
4. Under **Facebook Login → Settings → Valid OAuth Redirect URIs** add the
   Supabase callback (this is Supabase's URL, not the app's):

   ```
   https://ngsrgiguwadwsbfsjrdf.supabase.co/auth/v1/callback
   ```

5. In **App settings → Basic**, copy the **App ID** and **App Secret** for the
   next step. (Take the app out of Development mode / set it Live when ready for
   real users.)

## 2. Supabase Dashboard — enable the Facebook provider

1. Open the project → **Authentication → Providers → Facebook**.
2. **Enable** it and paste the **App ID** and **App Secret** from step 1.
3. Save.

## 3. Supabase Dashboard — URL configuration

**Authentication → URL Configuration** (shared with Google — the app redirects
the browser to `${origin}/auth/callback?next=/dashboard` for both providers):

- **Site URL**: the production app origin, e.g. `https://meet-m.vercel.app`.
- **Redirect URLs** — add both so the app's own callback is allowed:

  ```
  https://meet-m.vercel.app/**
  http://localhost:3000/**
  ```

  (Supabase must allow that origin.)

## 4. App env

Set `NEXT_PUBLIC_APP_URL` in each environment's `.env` (it is the SSR fallback
origin for building the `/auth/callback` redirect — the same var Google uses, no
new variable is required):

```
NEXT_PUBLIC_APP_URL=https://meet-m.vercel.app   # http://localhost:3000 for local
```

That's it. After steps 1–4 the Facebook button starts the real flow: Facebook →
`https://ngsrgiguwadwsbfsjrdf.supabase.co/auth/v1/callback` → back to the app's
`/auth/callback`, which exchanges the code for a session and lands on
`/dashboard`.

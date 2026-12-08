/**
 * Email existence lookup (email-auth parity, owner decision D1(a)).
 *
 * This endpoint is LOOKUP-ONLY: it reports whether an email is registered and
 * sends NO email and mints NO session token. The browser is the one auth
 * authority for sign-in — it sends the real magic-link email via
 * `supabase.auth.signInWithOtp` once this lookup confirms the user exists (see
 * `src/services/auth/auth-store.ts` signInWithEmail).
 *
 * The admin branch (getUserByEmail / email_exists RPC) uses the shared
 * service-role factory; the anon fallback branch (email_exists RPC) uses the
 * server-side no-session anon factory. Both preserve the legacy response
 * shapes: `{ success:false, code:'user_not_found' }` at HTTP 200 for an
 * unregistered email, `{ success:true, exists:true, user }` for a registered
 * one. The previous `generateLink`/`tokenHash` no-email login path is REMOVED
 * (report D6): it logged users in without an email, contradicting the legacy
 * "we emailed you a login link" behaviour.
 */
import { createServiceRoleClient } from '../../../lib/supabase/server'
import { createAnonServerClient } from '../../../lib/supabase/anon-server'

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const { email } = req.body || {}

  if (!email || typeof email !== 'string') {
    return res.status(400).json({ error: 'Email is required.' })
  }

  if (!SUPABASE_URL) {
    return res.status(500).json({ error: 'Supabase URL is not configured.' })
  }

  const normalizedEmail = email.trim().toLowerCase()

  try {
    let user = null

    if (SERVICE_ROLE_KEY) {
      const supabaseAdmin = createServiceRoleClient()

      // 1. Check if user exists via Admin API
      if (
        supabaseAdmin.auth?.admin &&
        typeof supabaseAdmin.auth.admin.getUserByEmail === 'function'
      ) {
        const { data: userData, error: userError } =
          await supabaseAdmin.auth.admin.getUserByEmail(normalizedEmail)

        if (userError && userError.message && !/user not found/i.test(userError.message)) {
          console.error('login: admin getUserByEmail error:', userError)
        }

        if (userData?.user) {
          user = {
            id: userData.user.id,
            email: userData.user.email,
          }
        } else if (userData?.id) {
          user = {
            id: userData.id,
            email: userData.email,
          }
        }
      }

      // 2. Fallback check via RPC or public tables if user not found via getUserByEmail
      if (!user) {
        const { data: rpcData, error: rpcError } = await supabaseAdmin.rpc('email_exists', {
          p_email: normalizedEmail,
        })

        if (rpcError && rpcError.message) {
          console.error('login: email_exists rpc error:', rpcError)
        }

        if (rpcData) {
          const { data: publicUser } = await supabaseAdmin
            .from('users')
            .select('id, email')
            .eq('email', normalizedEmail)
            .maybeSingle()

          if (publicUser) {
            user = { id: publicUser.id, email: publicUser.email }
          } else {
            // Also check events table if user created events
            const { data: eventUser } = await supabaseAdmin
              .from('events')
              .select('user_id')
              .eq('user_id', normalizedEmail)
              .maybeSingle()

            user = {
              id: eventUser?.user_id || normalizedEmail,
              email: normalizedEmail,
            }
          }
        }
      }

      // If user is definitely not registered
      if (!user) {
        return res.status(200).json({
          success: false,
          exists: false,
          code: 'user_not_found',
          message: 'האימייל לא רשום במערכת. ניתן להירשם כעת.',
        })
      }

      // 3. User is registered. The browser sends the real magic-link email via
      // signInWithOtp — this endpoint does NOT mint a token or send an email.
      return res.status(200).json({
        success: true,
        exists: true,
        user: {
          id: user.id,
          email: user.email,
        },
      })
    }

    // Fallback if SERVICE_ROLE_KEY is missing
    if (SUPABASE_ANON_KEY) {
      const supabaseClient = createAnonServerClient()

      const { data: rpcExists } = await supabaseClient.rpc('email_exists', {
        p_email: normalizedEmail,
      })

      if (!rpcExists) {
        return res.status(200).json({
          success: false,
          exists: false,
          code: 'user_not_found',
          message: 'האימייל לא רשום במערכת. ניתן להירשם כעת.',
        })
      }

      return res.status(200).json({
        success: true,
        exists: true,
        user: {
          id: normalizedEmail,
          email: normalizedEmail,
        },
      })
    }

    return res.status(500).json({ error: 'Supabase configuration is missing.' })
  } catch (err) {
    console.error('login handler unexpected error:', err)
    return res.status(500).json({
      success: false,
      error: err?.message || 'Internal server error',
    })
  }
}

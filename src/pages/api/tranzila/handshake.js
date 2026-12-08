import { createAnonServerClient } from '../../../lib/supabase/anon-server'
import { createServiceRoleClient } from '../../../lib/supabase/server'
import { checkoutProduct, INVITATION_PLANS } from '../../../services/payment/plans'
import { isProviderTestModeEnabled } from '../../../lib/development/provider-test-mode'
import { hasSuccessfulPayment } from '../../../lib/development/payment-access'
import { CheckoutMode } from '../../../domain/checkout-mode'
import { getTranzilaReportsConfig } from '../../../lib/payment/tranzila-report'

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store')
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  const token = /^Bearer (.+)$/i.exec(req.headers.authorization || '')?.[1]
  if (!token) return res.status(401).json({ error: 'Unauthorized' })
  const { eventId, planId, quantity = 1, paymentMode } = req.body || {}
  const plan = typeof planId === 'string' ? checkoutProduct(planId, quantity) : null
  if (!eventId || !plan) return res.status(400).json({ error: 'Invalid event or plan' })
  if (paymentMode !== undefined && !Object.values(CheckoutMode).includes(paymentMode))
    return res.status(400).json({ error: 'Invalid payment mode' })

  try {
    const auth = createAnonServerClient({ Authorization: `Bearer ${token}` })
    const {
      data: { user },
      error: authError,
    } = await auth.auth.getUser(token)
    if (authError || !user) return res.status(401).json({ error: 'Unauthorized' })
    const db = createServiceRoleClient()
    const { data: event, error: eventError } = await db
      .from('events')
      .select('id,event_details,status,allowed_guests,selected_plan,messages_sent_count')
      .eq('id', eventId)
      .eq('user_id', user.id)
      .maybeSingle()
    if (eventError) return res.status(500).json({ error: 'Event lookup failed' })
    if (!event) return res.status(403).json({ error: 'Event not owned by user' })
    if (event.status === 'archived') return res.status(403).json({ error: 'Event unavailable' })
    const { count: guestCount, error: countError } = await db
      .from('invited_guests')
      .select('id', { count: 'exact', head: true })
      .eq('event_id', eventId)
    if (countError) return res.status(500).json({ error: 'Guest count unavailable' })
    if (!guestCount || (!plan.isAddon && guestCount > plan.messages)) {
      return res.status(400).json({ error: 'Selected plan cannot cover guest count' })
    }

    const canSimulate = isProviderTestModeEnabled('payment')
    if (!canSimulate && paymentMode === CheckoutMode.Simulate)
      return res.status(403).json({ error: 'Test checkout is disabled' })
    const isTest = canSimulate && paymentMode === CheckoutMode.Simulate
    if (
      plan.isAddon &&
      !(await hasSuccessfulPayment(db, eventId, user.id, { allowTestPayments: isTest }))
    )
      return res.status(402).json({ error: 'Payment required before purchasing extra messages' })
    if (!isTest && event.event_details?.provider_test_payment === true)
      return res.status(409).json({ error: 'Use a separate event for real checkout' })
    if (isTest && event.selected_plan) {
      const base = await db
        .from('transactions')
        .select('transaction_data')
        .eq('event_id', eventId)
        .eq('user_id', user.id)
        .eq('status', 'success')
        .in(
          'description',
          INVITATION_PLANS.filter((item) => item.id !== 'addon').map((item) => item.id),
        )
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
      if (base.error || base.data?.transaction_data?.provider_test_mode !== true)
        return res.status(409).json({ error: 'Use a separate event for test checkout' })
    }
    if (
      isTest &&
      !plan.isAddon &&
      ((event.messages_sent_count || 0) > 0 ||
        (event.selected_plan && event.event_details?.provider_test_payment !== true))
    )
      return res.status(409).json({ error: 'Cannot replace an existing package in test mode' })

    const terminal = process.env.TRANZILA_TERMINAL_NAME
    const password =
      process.env.TRANZILA_TERMINAL_PASSWORD ||
      process.env.TRANZILA_TOKEN_PASSWORD ||
      process.env.TRANZILA_PW
    if (!isTest && (!terminal || !password || terminal === 'jira')) {
      return res.status(503).json({ error: 'Payment terminal credentials are not configured' })
    }

    if (!isTest && !getTranzilaReportsConfig())
      return res.status(503).json({ error: 'Payment confirmation is not configured' })

    const readiness = await db.rpc(
      isTest ? 'invitation_billing_ready' : 'tranzila_verification_ready',
    )
    if (readiness.error || readiness.data !== true)
      return res.status(503).json({ error: 'Payment fulfillment is not configured' })

    const { data: transaction, error: insertError } = await db
      .from('transactions')
      .insert({
        user_id: user.id,
        event_id: eventId,
        amount: plan.price,
        currency: '1',
        description: plan.description,
        status: 'pending',
        transaction_data: isTest ? { provider_test_mode: true } : { provider_terminal: terminal },
      })
      .select('id')
      .single()
    if (insertError || !transaction)
      return res.status(500).json({ error: 'Could not create payment' })

    if (isTest) {
      if (!plan.isAddon) {
        const updated = await db
          .from('events')
          .update({
            event_details: {
              ...(event.event_details || {}),
              checkout_required: true,
              provider_test_payment: true,
              progress_step: 4,
            },
          })
          .eq('id', eventId)
          .eq('user_id', user.id)
        if (updated.error) return res.status(500).json({ error: 'Could not prepare test checkout' })
      }
      const fulfilled = await db.rpc('fulfill_invitation_payment', {
        p_payment: transaction.id,
        p_paid: true,
        p_response: 'TEST',
        p_confirmation: null,
        p_index: null,
        p_payload: { provider_test_mode: true },
      })
      if (fulfilled.error) return res.status(503).json({ error: 'Test payment fulfillment failed' })
      return res.status(200).json({ mode: 'mock', isTestPayment: true, paymentId: transaction.id })
    }

    const url = new URL('https://api.tranzila.com/v1/handshake/create')
    url.searchParams.set('supplier', terminal)
    url.searchParams.set('sum', plan.price.toFixed(2))
    url.searchParams.set('TranzilaPW', password)
    const response = await fetch(url, { headers: { Accept: 'application/json' } })
    const body = await response.text()
    let thtk
    try {
      thtk = JSON.parse(body).thtk
    } catch {
      thtk = new URLSearchParams(body).get('thtk')
    }
    if (!response.ok || !thtk) {
      await db.from('transactions').update({ status: 'failed' }).eq('id', transaction.id)
      return res.status(502).json({ error: 'Payment provider unavailable' })
    }

    const { error: eventUpdateError } = plan.isAddon
      ? { error: null }
      : await db
          .from('events')
          .update({
            event_details: {
              ...(event.event_details || {}),
              checkout_required: true,
              progress_step: 4,
            },
          })
          .eq('id', eventId)
          .eq('user_id', user.id)
    if (eventUpdateError)
      return res.status(500).json({ error: 'Could not lock event before payment' })
    return res.status(200).json({
      paymentId: transaction.id,
      amount: plan.price.toFixed(2),
      thtk,
      googlePay:
        !['jira', 'demo'].includes(terminal) &&
        !['1', 'true'].includes(process.env.NEXT_PUBLIC_DISABLE_GOOGLE_PAY),
      applePay:
        !['jira', 'demo'].includes(terminal) &&
        !['1', 'true'].includes(process.env.NEXT_PUBLIC_DISABLE_APPLE_PAY),
      iframeUrl: `https://direct.tranzila.com/${encodeURIComponent(terminal)}/iframenew.php`,
    })
  } catch {
    console.error('Checkout initialization failed')
    return res.status(500).json({ error: 'Checkout initialization failed' })
  }
}

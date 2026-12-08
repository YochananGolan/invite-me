/**
 * Server-side fetch for guest RSVP data. Uses service role to bypass RLS.
 * Used by getServerSideProps and API.
 *
 * Transferred as-is except the supabase client: the legacy inline
 * `SERVICE_ROLE_KEY || ANON_KEY` fallback is dropped in favor of the shared
 * service-role factory (`src/lib/supabase/server.ts`), which fail-fasts when the
 * service key is missing instead of silently downgrading to anon.
 */
import { createServiceRoleClient } from './supabase/server'
import { RSVP_COUNT_FIELDS, safeRsvpImage } from '../domain/guest-rsvp'
import { getSavedInvitationImageUrl } from './invitationImageUrl'

const PUBLIC_EVENT_FIELDS = [
  'title',
  'event_name',
  'date',
  'event_date',
  'start_datetime',
  'end_datetime',
  'time',
  'event_time',
  'chuppahTime',
  'chuppah_time',
  'hallName',
  'hall_name',
  'hallAddress',
  'hall_address',
  'brideName',
  'groomName',
  'brideParents',
  'groomParents',
  'boyName',
  'boyParents',
  'girlName',
  'girlParents',
  'babyParents',
  'birthdayName',
  'birthdayAge',
  'businessName',
  'businessContact',
  'hostName',
  'invitation_text',
  'custom_invitation_text',
  'customEventDescription',
  'template_src',
]

export async function fetchGuestRsvpData(eventId, guestId) {
  let supabase
  try {
    supabase = createServiceRoleClient()
  } catch (err) {
    console.error('[fetchGuestRsvp] Supabase not configured:', err?.message || err)
    return { error: 'Server not configured' }
  }

  const { data: guest, error: guestErr } = await supabase
    .from('invited_guests')
    .select(
      [
        'id',
        'event_id',
        'first_name',
        'last_name',
        'status',
        'table_number',
        'allergy_note',
        'allergy_details',
        'notes',
        ...RSVP_COUNT_FIELDS,
      ].join(','),
    )
    .eq('id', guestId)
    .eq('event_id', eventId)
    .single()

  if (guestErr || !guest) {
    return { error: 'Guest not found' }
  }

  const { data: ev, error: evErr } = await supabase
    .from('events')
    .select('invitation_path, event_details')
    .eq('id', eventId)
    .single()

  if (evErr) {
    return { error: 'Failed to load event' }
  }

  const rawEventDetails = (() => {
    const ed = ev?.event_details
    if (!ed) return {}
    try {
      return typeof ed === 'string' ? JSON.parse(ed) : ed
    } catch {
      return {}
    }
  })()
  // The same jsonb stores organizer/editor state: publish only explicit guest-facing fields.
  const eventDetails = Object.fromEntries(
    PUBLIC_EVENT_FIELDS.filter((key) => typeof rawEventDetails?.[key] === 'string').map((key) => [
      key,
      rawEventDetails[key],
    ]),
  )
  if (Array.isArray(rawEventDetails?.invitation_text_lines))
    eventDetails.invitation_text_lines = rawEventDetails.invitation_text_lines.filter(
      (line) => typeof line === 'string',
    )

  let invitationUrl = ''
  if (ev?.invitation_path) {
    invitationUrl = getSavedInvitationImageUrl(supabase, ev.invitation_path)
    if (invitationUrl && !/^https?:\/\//i.test(ev.invitation_path))
      invitationUrl += (invitationUrl.includes('?') ? '&' : '?') + 't=' + Date.now()
  } else if (eventDetails?.template_src) {
    const t = eventDetails.template_src
    invitationUrl = t.startsWith('http') ? t : t.startsWith('/') ? t : '/' + t
  }

  invitationUrl = safeRsvpImage(invitationUrl)
  return { guest: { ...guest, phone: null }, eventDetails, invitationUrl }
}

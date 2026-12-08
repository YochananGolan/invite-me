/**
 * Public API for guest RSVP - uses service role to bypass RLS.
 * Allows unauthenticated guests to view and update their RSVP.
 *
 * Transferred as-is except the inline supabase client: the legacy
 * `SERVICE_ROLE_KEY || ANON_KEY` fallback is dropped in favor of the shared
 * service-role factory (fail-fast when the service key is missing).
 */
import { createServiceRoleClient } from '../../lib/supabase/server'
import { fetchGuestRsvpData } from '../../lib/fetchGuestRsvp'
import {
  RSVP_COUNT_FIELDS,
  validRsvpNotes,
  MAX_RSVP_COUNT,
  MAX_RSVP_ALLERGY_TEXT_LENGTH,
  isRsvpAllergyList,
  rsvpAllergyCounts,
  rsvpAllergyNote,
  rsvpValidationIssue,
} from '../../domain/guest-rsvp'

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0')
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

  if (req.method === 'OPTIONS') {
    return res.status(200).end()
  }

  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const eventId = req.query.eventId || req.body?.eventId
  const guestId = req.query.guestId || req.body?.guestId

  if (
    typeof eventId !== 'string' ||
    typeof guestId !== 'string' ||
    !eventId ||
    !guestId ||
    eventId.length > 128 ||
    guestId.length > 128
  ) {
    return res.status(400).json({ error: 'Missing eventId or guestId' })
  }

  if (req.method === 'GET') {
    try {
      const result = await fetchGuestRsvpData(eventId, guestId)
      if (result.error) {
        return res
          .status(result.error === 'Guest not found' ? 404 : 500)
          .json({ error: result.error })
      }
      return res.status(200).json(result)
    } catch (e) {
      console.error('[guest-rsvp] GET error:', e)
      return res.status(500).json({ error: 'Failed to load data' })
    }
  }

  if (req.method === 'POST') {
    const body = req.body || {}
    const {
      status,
      adults = 0,
      children = 0,
      veg_adults = 0,
      veg_children = 0,
      vegan_adults = 0,
      vegan_children = 0,
      glatt_adults = 0,
      glatt_children = 0,
      celiac_adults = 0,
      celiac_children = 0,
      allergy_note = '',
      notes,
    } = body

    if (!status || !['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' })
    }
    const counts = Object.fromEntries(RSVP_COUNT_FIELDS.map((key) => [key, Number(body[key] ?? 0)]))
    if (
      RSVP_COUNT_FIELDS.some(
        (key) =>
          (body[key] !== undefined &&
            typeof body[key] !== 'number' &&
            typeof body[key] !== 'string') ||
          !Number.isInteger(counts[key]) ||
          counts[key] < 0 ||
          counts[key] > MAX_RSVP_COUNT,
      )
    ) {
      return res.status(400).json({ error: 'Invalid guest counts', code: 'invalidCounts' })
    }
    if (typeof allergy_note !== 'string') {
      return res
        .status(400)
        .json({ error: 'Invalid allergy description', code: 'invalidAllergies' })
    }
    if (allergy_note.length > MAX_RSVP_ALLERGY_TEXT_LENGTH) {
      return res
        .status(400)
        .json({ error: 'Allergy description too long', code: 'allergyTextTooLong' })
    }
    if (notes !== undefined && !validRsvpNotes(notes)) {
      return res.status(400).json({ error: 'Invalid notes', code: 'notesTooLong' })
    }
    if (body.allergy_details !== undefined && !isRsvpAllergyList(body.allergy_details)) {
      return res.status(400).json({ error: 'Invalid allergy rows', code: 'invalidAllergies' })
    }
    const allergyRows = body.allergy_details ?? [
      {
        id: 'legacy',
        note: allergy_note,
        adults: counts.allergy_adults,
        children: counts.allergy_children,
      },
    ]
    if (body.allergy_details !== undefined) Object.assign(counts, rsvpAllergyCounts(allergyRows))
    if (status === 'approved') {
      const issue = rsvpValidationIssue(counts, allergyRows, notes ?? '')
      if (issue) return res.status(400).json({ error: 'Invalid RSVP details', code: issue })
    }
    let supabase
    try {
      supabase = createServiceRoleClient()
    } catch {
      return res.status(500).json({ error: 'Server not configured' })
    }

    try {
      const updatePayload = {
        status,
        adults: Number(adults) || 0,
        children: Number(children) || 0,
        veg_adults: Number(veg_adults) || 0,
        veg_children: Number(veg_children) || 0,
        vegan_adults: Number(vegan_adults) || 0,
        vegan_children: Number(vegan_children) || 0,
        glatt_adults: Number(glatt_adults) || 0,
        glatt_children: Number(glatt_children) || 0,
        celiac_adults: Number(celiac_adults) || 0,
        celiac_children: Number(celiac_children) || 0,
        allergy_adults: counts.allergy_adults,
        allergy_children: counts.allergy_children,
        allergy_note: rsvpAllergyNote(allergyRows),
        allergy_details:
          body.allergy_details !== undefined
            ? allergyRows.map((row) => ({
                id: row.id,
                note: row.note.trim(),
                adults: row.adults,
                children: row.children,
              }))
            : null,
        // Older clients omit notes; do not erase a comment when they update RSVP.
        ...(notes !== undefined ? { notes: notes.trim() } : {}),
      }
      if (status === 'rejected') {
        for (const key of RSVP_COUNT_FIELDS) updatePayload[key] = 0
        updatePayload.allergy_note = ''
        updatePayload.allergy_details = []
      }

      const { data, error } = await supabase
        .from('invited_guests')
        .update(updatePayload)
        .eq('id', guestId)
        .eq('event_id', eventId)
        .select('id, status')
        .single()

      if (error) {
        if (error.message === 'TABLE_CAPACITY_EXCEEDED')
          return res.status(409).json({ code: 'TABLE_CAPACITY_EXCEEDED' })
        console.error('[guest-rsvp] UPDATE error:', error)
        return res.status(500).json({ error: 'Failed to save' })
      }

      return res.status(200).json({ success: true, data })
    } catch (e) {
      console.error('[guest-rsvp] POST error:', e)
      return res.status(500).json({ error: 'Failed to save' })
    }
  }
}

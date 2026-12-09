import { describe, expect, it } from 'vitest'
import {
  initialRsvpCounts,
  validRsvpCounts,
  rsvpSubmission,
  rsvpNavigation,
  safeRsvpImage,
  initialRsvpAllergies,
  rsvpAllergyCounts,
  rsvpValidationIssue,
  type RsvpAllergy,
} from './guest-rsvp'
import { makeGuest } from '@/test/fixtures/guest-list'

describe('RSVP rules', () => {
  const counts = initialRsvpCounts(makeGuest('test', { adults: 2, children: 1 }))
  const rows: [RsvpAllergy, RsvpAllergy] = [
    { id: 'one', note: 'Test nuts, milk', adults: 1, children: 0 },
    { id: 'two', note: 'Test eggs', adults: 1, children: 0 },
  ]
  it('preserves separate allergy groups on reopening and falls back for legacy notes', () => {
    const request = rsvpSubmission('e', 'g', counts, rows, true)
    const restored = initialRsvpAllergies(
      { allergy_note: request.allergy_note ?? null, allergy_details: request.allergy_details },
      counts,
    )
    expect(restored.map(({ note, adults, children }) => ({ note, adults, children }))).toEqual(
      rows.map(({ note, adults, children }) => ({ note, adults, children })),
    )
    expect(
      initialRsvpAllergies({ allergy_note: 'Old; combined' }, { ...counts, allergy_adults: 2 })[0],
    ).toMatchObject({ note: 'Old; combined', adults: 2 })
  })
  it('counts each allergy group once, regardless of the number of allergies in its note', () => {
    expect(rsvpAllergyCounts(rows.slice(0, 1))).toEqual({ allergy_adults: 1, allergy_children: 0 })
    expect(rsvpAllergyCounts(rows)).toEqual({ allergy_adults: 2, allergy_children: 0 })
    expect(
      rsvpValidationIssue({ ...counts, adults: 1, ...rsvpAllergyCounts(rows) }, rows, ''),
    ).toBe('preferencesExceeded')
  })
  it('reports specific errors for missing descriptions and excessive text', () => {
    const effective = { ...counts, allergy_adults: 1 }
    expect(rsvpValidationIssue(effective, [{ ...rows[0], note: '   ' }], '')).toBe(
      'allergyDescriptionRequired',
    )
    expect(rsvpValidationIssue(effective, [{ ...rows[0], note: 'x'.repeat(2001) }], '')).toBe(
      'allergyTextTooLong',
    )
    expect(rsvpValidationIssue(effective, [rows[0]], 'x'.repeat(2001))).toBe('notesTooLong')
    expect(rsvpValidationIssue(effective, [{ ...rows[0], note: 'x'.repeat(2000) }], '')).toBeNull()
    expect(
      rsvpValidationIssue(
        { ...counts, allergy_adults: 2 },
        rows.map((row) => ({ ...row, note: 'x'.repeat(1000) })),
        '',
      ),
    ).toBe('allergyTextTooLong')
  })
  it('allows a children-only response and rejects fractional or negative group counts', () => {
    const childrenOnly = { ...initialRsvpCounts(makeGuest('child')), adults: 0, children: 1 }
    expect(rsvpValidationIssue(childrenOnly, [], '')).toBeNull()
    expect(rsvpValidationIssue({ ...childrenOnly, children: 0.5 }, [], '')).toBe('invalidCounts')
    expect(rsvpValidationIssue({ ...childrenOnly, children: -1 }, [], '')).toBe('invalidCounts')
  })
  it('rejects negative, fractional and excessive preferences', () => {
    expect(validRsvpCounts(counts)).toBe(true)
    expect(validRsvpCounts({ ...counts, adults: -1 })).toBe(false)
    expect(validRsvpCounts({ ...counts, children: 1.5 })).toBe(false)
    expect(validRsvpCounts({ ...counts, veg_adults: 3 })).toBe(false)
  })
  it('allows one attendee with overlapping dietary requirements', () => {
    const single = initialRsvpCounts(makeGuest('single', { adults: 1, children: 0 }))
    expect(validRsvpCounts(single)).toBe(true)
    expect(validRsvpCounts({ ...single, celiac_adults: 1, allergy_adults: 1 })).toBe(true)
    expect(validRsvpCounts({ ...single, allergy_adults: 2 })).toBe(false)
    expect(validRsvpCounts({ ...single, veg_children: 1 })).toBe(false)
    expect(validRsvpCounts({ ...single, adults: 0 })).toBe(false)
  })
  it('limits adults and children together to ten seats', () => {
    expect(validRsvpCounts({ ...counts, adults: 7, children: 3 })).toBe(true)
    expect(validRsvpCounts({ ...counts, adults: 7, children: 4 })).toBe(false)
  })
  it('clears preferences and headcount on rejection', () => {
    expect(
      rsvpSubmission('e', 'g', counts, [{ id: 'a', note: 'Test', adults: 1, children: 0 }], false),
    ).toMatchObject({ status: 'rejected', adults: 0, children: 0, allergy_note: '' })
  })
  it('uses Israel event time for the calendar and encodes navigation queries', () => {
    const links = rsvpNavigation({
      date: '2099-01-15',
      time: '19:30',
      hallAddress: 'Test & Hall',
      title: 'Test',
    })
    expect(links.maps).toContain('Test%20%26%20Hall')
    const params = new URL(links.calendar).searchParams
    expect(params.get('dates')).toBe('20990115T173000Z/20990115T203000Z')
    expect(params.get('ctz')).toBe('Asia/Jerusalem')
    expect(rsvpNavigation({ date: '2099-99-99', time: '99:99' }).calendar).toBe('')
  })
  it('rejects executable and protocol-relative image URLs', () => {
    expect(safeRsvpImage('javascript:alert(1)')).toBe('')
    expect(safeRsvpImage('//external.test/image')).toBe('')
    expect(safeRsvpImage('/test.jpg')).toBe('/test.jpg')
  })
})

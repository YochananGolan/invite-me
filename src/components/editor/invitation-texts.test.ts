import { describe, expect, it } from 'vitest'

import { createEventDraft } from '@/domain/event-draft'
import { invitationTexts } from './invitation-texts'

describe('event details on the invitation', () => {
  it('includes every populated wedding field as editable text', () => {
    const draft = createEventDraft('חתונה', 'template-1')
    Object.assign(draft.details, {
      brideName: 'כלה',
      groomName: 'חתן',
      brideParents: 'הורי כלה',
      groomParents: 'הורי חתן',
      date: '2026-10-24',
      time: '18:15',
      chuppahTime: '19:30',
      hallName: 'אולם בדיקה',
      hallAddress: 'רחוב בדיקה 12',
      tableCount: '20',
    })

    expect(invitationTexts(draft).some((line) => line.key === 'tableCount')).toBe(false)
    const text = invitationTexts(draft)
      .map((line) => line.text)
      .join(' | ')
    for (const value of [
      'כלה',
      'חתן',
      'הורי כלה',
      'הורי חתן',
      '24 . 10 . 2026',
      '18:15',
      '19:30',
      'אולם בדיקה',
      'רחוב בדיקה 12',
    ]) {
      expect(text).toContain(value)
    }
  })

  it.each([
    ['בר מצווה', { boyName: 'נועם', boyParents: 'הורי נועם' }],
    ['בת מצווה', { girlName: 'מיה', girlParents: 'הורי מיה' }],
    ['ברית', { babyParents: 'הורי התינוק' }],
    ['בריתה', { babyParents: 'הורי התינוקת' }],
    ['יום הולדת', { birthdayName: 'דנה', birthdayAge: '12' }],
    ['אירוע עסקי', { businessName: 'חברה', businessContact: 'איש קשר' }],
    ['הפרשת חלה', { hostName: 'מארחת' }],
  ] as const)('includes the populated fields for %s', (eventType, fields) => {
    const draft = createEventDraft(eventType, 'template-1')
    Object.assign(draft.details, fields)
    const text = invitationTexts(draft)
      .map((line) => line.text)
      .join(' | ')
    for (const value of Object.values(fields)) expect(text).toContain(value)
  })
})

import { describe, expect, it } from 'vitest'
import { importReply } from './replies'

describe('WhatsApp table validation replies', () => {
  it('explains valid positive table numbers and requires selecting a table again', () => {
    expect(importReply({ code: 'invalid_table', tableCount: '10', table: null })).toBe(
      'מספר השולחן אינו תקין. שלחו מספר שלם וחיובי עד 6 ספרות. לא נבחר שולחן; לאחר בחירה תקינה שלחו שוב את אנשי הקשר.',
    )
  })

  it('directs the owner to event settings when the table count is missing', () => {
    expect(importReply({ code: 'table_count_missing' })).toBe(
      'יש להגדיר באתר כמות שולחנות תקינה לאירוע, ואז לשלוח שוב מספר שולחן. אנשי הקשר לא נוספו.',
    )
  })
})

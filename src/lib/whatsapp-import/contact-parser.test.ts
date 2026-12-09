import { describe, expect, it } from 'vitest'
import { parseContactBatch, parseIncomingImport } from './contact-parser'

function card(name = 'אורח Test', tel = '0500000001'): { displayName: string; vcard: string } {
  return {
    displayName: name,
    vcard: `BEGIN:VCARD\nVERSION:3.0\nFN:${name}\nitem1.TEL;waid=972500000001:${tel}\nEND:VCARD`,
  }
}
const base = {
  typeWebhook: 'incomingMessageReceived',
  idMessage: 'test-1',
  timestamp: 1000,
  instanceData: { idInstance: 1000000001 },
  senderData: { chatId: '972500000001@c.us', sender: '972500000001@c.us' },
}
describe('WhatsApp contact parsing', () => {
  it('parses grouped TEL properties, Unicode, folding and escaped characters', () => {
    expect(parseContactBatch([card('אורח\\, Example', '+972 50 000 0001')])).toEqual({
      contacts: [{ name: 'אורח, Example', phone: '0500000001' }],
      invalid: 0,
    })
    const folded = card()
    folded.vcard = folded.vcard.replace('FN:אורח Test', 'FN:אורח\r\n  Test')
    expect(parseContactBatch([folded]).contacts[0]?.name).toBe('אורח Test')
  })
  it('rejects malformed/multiple cards and ambiguous phones while preserving the valid portion', () => {
    const ambiguous = card()
    ambiguous.vcard = ambiguous.vcard.replace('END:VCARD', 'TEL:0500000002\nEND:VCARD')
    expect(parseContactBatch([ambiguous, {}, card('Valid')])).toMatchObject({
      contacts: [{ name: 'Valid' }],
      invalid: 2,
    })
    expect(parseContactBatch([{ vcard: card().vcard + '\n' + card().vcard }]).invalid).toBe(1)
  })
  it('treats equivalent numbers on one card as one phone and rejects unsupported numbers', () => {
    const same = card()
    same.vcard = same.vcard.replace('END:VCARD', 'TEL:+972500000001\nEND:VCARD')
    expect(parseContactBatch([same, card('Other', '+14150000000')])).toMatchObject({
      contacts: [{ phone: '0500000001' }],
      invalid: 1,
    })
  })
  it('handles the documented single and contacts-array webhook formats', () => {
    expect(
      parseIncomingImport(
        { ...base, messageData: { typeMessage: 'contactMessage', contactMessageData: card() } },
        '1000000001',
      )?.command,
    ).toMatchObject({ kind: 'contacts', contacts: [{ phone: '0500000001' }] })
    expect(
      parseIncomingImport(
        {
          ...base,
          messageData: {
            typeMessage: 'contactsArrayMessage',
            messageData: { contacts: [card(), card('Other', '0500000002')] },
          },
        },
        '1000000001',
      )?.command.contacts,
    ).toHaveLength(2)
  })
  it('ignores group chats, wrong instances, outgoing messages and status notifications', () => {
    expect(
      parseIncomingImport({ ...base, typeWebhook: 'outgoingMessageStatus' }, '1000000001'),
    ).toBeNull()
    expect(
      parseIncomingImport({ ...base, senderData: { chatId: '123@g.us' } }, '1000000001'),
    ).toBeNull()
    expect(parseIncomingImport(base, '1000000002')).toBeNull()
    expect(parseIncomingImport({ ...base, fromMe: true }, '1000000001')).toBeNull()
  })
  it('requires message IDs, limits batch size and interprets only explicit commands', () => {
    expect(() => parseIncomingImport({ ...base, idMessage: null }, '1000000001')).toThrow(
      'MESSAGE_ID',
    )
    expect(() => parseContactBatch(Array(101).fill(card()))).toThrow('CONTACT_LIMIT')
    const text = (value: string) =>
      parseIncomingImport(
        {
          ...base,
          messageData: { typeMessage: 'textMessage', textMessageData: { textMessage: value } },
        },
        '1000000001',
      )?.command
    expect(text('שולחן 0012')).toEqual({ kind: 'table', value: '12' })
    expect(text('0')).toEqual({ kind: 'table', value: '0' })
    expect(text('-1')).toEqual({ kind: 'table', value: '-1' })
    expect(text('שולחן 1.5')).toEqual({ kind: 'table', value: '1.5' })
    expect(text('CONNECT ' + 'a'.repeat(48))).toEqual({ kind: 'connect', value: 'a'.repeat(48) })
    expect(
      text(
        'שלום! אני רוצה להוסיף אורחים לאירוע שלי בתאריך 12.12.2099 🎉\n\nCONNECT ' + 'a'.repeat(48),
      ),
    ).toEqual({ kind: 'connect', value: 'a'.repeat(48) })
    expect(text('Here is someone 0500000001')).toEqual({ kind: 'help' })
  })
})

import ICAL from 'ical.js'
import { isValidGuestPhone, normalizeGuestPhone } from '@/domain/guest-identity'
import { readWhatsAppConnectCode } from '@/domain/whatsapp-connect'

export const MAX_CONTACTS = 100
const MAX_VCARD_LENGTH = 16_384
export interface ImportedContact {
  name: string
  phone: string
}
export interface ContactBatch {
  contacts: ImportedContact[]
  invalid: number
}

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {}
}

/** Never infer a number from an unrelated text field or silently choose among phones. */
export function parseContactBatch(raw: unknown[]): ContactBatch {
  if (raw.length > MAX_CONTACTS) throw new Error('CONTACT_LIMIT')
  const contacts: ImportedContact[] = []
  let invalid = 0
  for (const entry of raw) {
    const card = record(entry)
    try {
      if (typeof card.vcard !== 'string' || card.vcard.length > MAX_VCARD_LENGTH)
        throw new Error('VCARD')
      // Green API uses vCard 3 with Apple-style grouped properties (item1.TEL).
      const source = card.vcard.replace(/^(item\d+)\./gim, '')
      const component = new ICAL.Component(ICAL.parse(source))
      if (component.name !== 'vcard') throw new Error('VCARD')
      const fn = component.getFirstPropertyValue('fn')
      const name = (
        typeof fn === 'string' ? fn : typeof card.displayName === 'string' ? card.displayName : ''
      ).trim()
      const phones = new Set(
        component
          .getAllProperties('tel')
          .map((property) => {
            const value = property.getFirstValue()
            return typeof value === 'string'
              ? normalizeGuestPhone(value.replace(/^tel:/i, '').split(';')[0] ?? '')
              : ''
          })
          .filter(isValidGuestPhone),
      )
      if (
        !name ||
        name.length > 200 ||
        [...name].some((char) => char.charCodeAt(0) < 32) ||
        phones.size !== 1
      )
        throw new Error('CONTACT')
      contacts.push({ name: name.replace(/\s+/g, ' '), phone: [...phones][0] ?? '' })
    } catch {
      invalid += 1
    }
  }
  return { contacts, invalid }
}

export interface IncomingImportMessage {
  instance: string
  messageId: string
  sender: string
  timestamp: number
  command: { kind: string; value?: string; contacts?: ImportedContact[]; invalid?: number }
}

export function parseIncomingImport(
  payload: unknown,
  expectedInstance: string,
): IncomingImportMessage | null {
  const p = record(payload),
    instance = record(p.instanceData),
    sender = record(p.senderData),
    data = record(p.messageData)
  if (p.typeWebhook !== 'incomingMessageReceived') return null
  if (String(instance.idInstance) !== expectedInstance) return null
  if (typeof sender.chatId !== 'string' || !/^\d{8,15}@c\.us$/.test(sender.chatId)) return null
  if (sender.sender !== sender.chatId || p.fromMe === true) return null
  if (typeof p.idMessage !== 'string' || !p.idMessage || p.idMessage.length > 200)
    throw new Error('MESSAGE_ID')
  if (!Number.isSafeInteger(p.timestamp) || Number(p.timestamp) <= 0) throw new Error('TIMESTAMP')
  let command: IncomingImportMessage['command'] = { kind: 'help' }
  if (data.typeMessage === 'contactMessage' || data.typeMessage === 'contactsArrayMessage') {
    const raw =
      data.typeMessage === 'contactMessage'
        ? [data.contactMessageData]
        : record(data.messageData).contacts
    if (!Array.isArray(raw) || raw.length === 0) throw new Error('CONTACTS')
    command = { kind: 'contacts', ...parseContactBatch(raw) }
  } else if (data.typeMessage === 'textMessage' || data.typeMessage === 'extendedTextMessage') {
    const text = String(
      record(data.textMessageData).textMessage ?? record(data.extendedTextMessageData).text ?? '',
    ).trim()
    const connect = readWhatsAppConnectCode(text)
    const table = /^(?:שולחן\s+)?(-?\d+(?:\.\d+)?)$/.exec(text)
    if (connect) command = { kind: 'connect', value: connect }
    else if (/^(STOP|CONFIRM|CANCEL)$/i.test(text)) command = { kind: text.toLowerCase() }
    else if (table?.[1] && text.length <= 100)
      command = { kind: 'table', value: table[1].replace(/^0+(?=\d)/, '') }
  } else return null
  return {
    instance: expectedInstance,
    messageId: p.idMessage,
    sender: sender.chatId,
    timestamp: Number(p.timestamp),
    command,
  }
}

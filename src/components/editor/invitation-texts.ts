import dayjs from 'dayjs'

import type { EventDraft, EventDetails } from '@/domain/event-draft'
import { he } from '@/i18n/he'

export interface InvitationTextLine {
  key: string
  text: string
  top: number
  fontSize: number
  fill?: string
}

type DetailKey = keyof EventDetails

const extraFields: ReadonlyArray<{ key: DetailKey; label: string }> = [
  { key: 'brideParents', label: he.eventDetails.wedding.fields.brideParents },
  { key: 'groomParents', label: he.eventDetails.wedding.fields.groomParents },
  { key: 'boyParents', label: he.eventDetails.childCelebration.parents },
  { key: 'girlParents', label: he.eventDetails.childCelebration.parents },
  { key: 'babyParents', label: he.eventDetails.babyCelebration.parents },
  { key: 'birthdayAge', label: he.eventDetails.birthday.age },
  { key: 'businessContact', label: he.eventDetails.business.contact },
]

const venueFields: ReadonlyArray<{ key: DetailKey; label: string }> = [
  { key: 'time', label: he.eventDetails.wedding.fields.time },
  { key: 'chuppahTime', label: he.eventDetails.wedding.fields.chuppahTime },
  { key: 'hallName', label: he.eventDetails.wedding.fields.hallName },
  { key: 'hallAddress', label: he.eventDetails.wedding.fields.hallAddress },
]

function mainText(draft: EventDraft): { text: string; usedFields: DetailKey[] } {
  const { details, eventType } = draft
  if (eventType === 'חתונה' || eventType === 'חינה' || eventType === 'מסיבת אירוסין') {
    return {
      text: [details.brideName, details.groomName].filter(Boolean).join(' & '),
      usedFields: ['brideName', 'groomName'],
    }
  }
  const mainField: DetailKey =
    eventType === 'בר מצווה'
      ? 'boyName'
      : eventType === 'בת מצווה'
        ? 'girlName'
        : eventType === 'יום הולדת'
          ? 'birthdayName'
          : eventType === 'אירוע עסקי'
            ? 'businessName'
            : eventType === 'הפרשת חלה'
              ? 'hostName'
              : 'babyParents'
  return { text: details[mainField], usedFields: [mainField] }
}

/** Maps every populated modal field to editable canvas text. */
export function invitationTexts(draft: EventDraft | null): InvitationTextLine[] {
  if (!draft) {
    return [
      { key: 'heading', text: he.invitationEditor.weddingHeading, top: 192, fontSize: 28 },
      {
        key: 'main',
        text: he.invitationEditor.sampleName,
        top: 272,
        fontSize: 66,
        fill: '#644f40',
      },
      { key: 'date', text: he.invitationEditor.sampleDate, top: 1090, fontSize: 37 },
      { key: 'hallName', text: he.invitationEditor.sampleHall, top: 1195, fontSize: 31 },
    ]
  }

  const { details } = draft
  const main = mainText(draft)
  const used = new Set<DetailKey>(main.usedFields)
  const heading = draft.eventType === 'חתונה' ? he.invitationEditor.weddingHeading : draft.eventType
  const lines: InvitationTextLine[] = [{ key: 'heading', text: heading, top: 192, fontSize: 28 }]
  if (main.text.trim()) {
    lines.push({ key: 'main', text: main.text.trim(), top: 272, fontSize: 66, fill: '#644f40' })
  }

  let extraTop = 430
  for (const { key, label } of extraFields) {
    const value = details[key].trim()
    if (!value || used.has(key)) continue
    lines.push({ key, text: `${label}: ${value}`, top: extraTop, fontSize: 30 })
    extraTop += 62
  }

  if (details.date.trim()) {
    const date = dayjs(details.date)
    lines.push({
      key: 'date',
      text: date.isValid() ? date.format('DD . MM . YYYY') : details.date.trim(),
      top: 820,
      fontSize: 37,
    })
  }

  let venueTop = details.date.trim() ? 910 : 820
  for (const { key, label } of venueFields) {
    const value = details[key].trim()
    if (!value) continue
    lines.push({ key, text: `${label}: ${value}`, top: venueTop, fontSize: 30 })
    venueTop += 70
  }

  return lines
}

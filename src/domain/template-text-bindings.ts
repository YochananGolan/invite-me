import dayjs from 'dayjs'
import type { EventDraft } from './event-draft'
import { formatHebrewDate, formatNumericHebrewDate } from './hebrew-date'
import type { InvitationTemplate } from './invitation-templates'

/** Resolves only declared fields; missing optional data never uses designer examples. */
export function templateTextBindings(draft: EventDraft | null): Record<string, string> {
  const details = draft?.details
  const date = details?.date ? dayjs(details.date) : null
  const validDate = date?.isValid() ? date : null
  const calendarDate = validDate?.hour(12).toDate()
  const format = (options: Intl.DateTimeFormatOptions): string =>
    calendarDate ? new Intl.DateTimeFormat('he-IL', options).format(calendarDate) : ''
  return {
    coupleNames: [details?.brideName, details?.groomName]
      .filter((name) => name?.trim())
      .map((name) => name?.trim())
      .join(' ו'),
    name: (draft?.eventType === 'בר מצווה' ? details?.boyName : details?.girlName)?.trim() ?? '',
    birthdayName: details?.birthdayName.trim() ?? '',
    businessName: details?.businessName.trim() ?? '',
    businessContact: details?.businessContact.trim() ?? '',
    hostName: details?.hostName.trim() ?? '',
    parents:
      (draft?.eventType === 'בר מצווה'
        ? details?.boyParents
        : draft?.eventType === 'בת מצווה'
          ? details?.girlParents
          : details?.babyParents
      )?.trim() ?? '',
    hallName: details?.hallName.trim() ?? '',
    hallAddress: details?.hallAddress.trim() ?? '',
    time: details?.time.trim() ?? '',
    date: validDate?.format('DD.MM.YYYY') ?? '',
    dateSpaced: validDate?.format('DD | MM | YYYY') ?? '',
    day: validDate?.format('DD') ?? '',
    dayMonth: validDate?.format('DD.MM.') ?? '',
    year: validDate?.format('YYYY') ?? '',
    weekday: format({ weekday: 'long' }),
    weekdayStacked: calendarDate
      ? `ביום\n${format({ weekday: 'long' }).replace(/^יום\s+/u, '')}`
      : '',
    month: format({ month: 'long' }),
    hebrewDate: calendarDate ? formatHebrewDate(calendarDate) : '',
    hebrewDateStacked: calendarDate
      ? formatHebrewDate(calendarDate).replace(/\s+(\S+)$/u, '\n$1')
      : '',
  }
}

export function resolveTemplateText(content: string, draft: EventDraft | null): string {
  const bindings = templateTextBindings(draft)
  return content.replace(/\{([a-zA-Z]+)\}/g, (_, field: string) => bindings[field] ?? '')
}

interface SavedTextObject {
  id: string
  [key: string]: unknown
}

/** Update old generated dates while preserving text the user has edited themselves. */
export function migrateTemplateDateTexts(
  objects: SavedTextObject[],
  template: InvitationTemplate,
  draft: EventDraft | null,
): SavedTextObject[] {
  const date = draft?.details.date ? dayjs(draft.details.date) : null
  if (!date?.isValid()) return objects
  const bindings = templateTextBindings(draft)
  const oldBindings: Record<string, string> = {
    ...bindings,
    hebrewDate: formatNumericHebrewDate(date.hour(12).toDate()),
  }
  const replacements = new Map<string, { previous: string; current: string }>()
  for (const layer of template.texts ?? []) {
    if (!layer.content.includes('{hebrewDate}')) continue
    replacements.set(`template-text-${layer.id}`, {
      previous: layer.content.replace(
        /\{([a-zA-Z]+)\}/g,
        (_, field: string) => oldBindings[field] ?? '',
      ),
      current: resolveTemplateText(layer.content, draft),
    })
  }
  return objects.map((object) => {
    const replacement = replacements.get(object.id)
    return replacement && object.text === replacement.previous
      ? { ...object, text: replacement.current }
      : object
  })
}

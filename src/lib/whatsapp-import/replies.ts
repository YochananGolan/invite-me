import dayjs from 'dayjs'
import { eventDate } from '@/domain/dashboard'
import type { EventRow } from '@/services/events/event-row'

/** Hebrew copy lives outside handlers and contains no raw guest contact data. */
export function connectMessage(event: Pick<EventRow, 'event_details'>, code: string): string {
  const date = eventDate(event)
  const greeting = date
    ? `שלום! אני רוצה להוסיף אורחים לאירוע שלי בתאריך ${dayjs(date).format('DD.MM.YYYY')} 🎉`
    : 'שלום! אני רוצה להוסיף אורחים לאירוע שלי 🎉'
  return `${greeting}\n\nCONNECT ${code}`
}

export interface ImportOutcome {
  code: string
  table?: string | null
  tableCount?: string
  eventLabel?: string
  added?: number
  duplicates?: number
  invalid?: number
  tableFull?: boolean
}
export function importReply(result: ImportOutcome): string {
  const tableHint = 'שלחו מספר שולחן, ואז צרפו אנשי קשר באמצעות צירוף > איש קשר. לסיום שלחו STOP.'
  switch (result.code) {
    case 'connected':
      return `חוברתם לאירוע: ${result.eventLabel ?? ''}. ${tableHint}`
    case 'confirm_switch':
      return `לעבור לאירוע ${result.eventLabel ?? ''}? שלחו CONFIRM לאישור או CANCEL לביטול. עד לאישור לא יתווספו אורחים.`
    case 'table':
      return `נבחר שולחן ${result.table}. כעת אפשר לשלוח אנשי קשר.`
    case 'invalid_table':
      return 'מספר השולחן אינו תקין. שלחו מספר שלם וחיובי עד 6 ספרות. לא נבחר שולחן; לאחר בחירה תקינה שלחו שוב את אנשי הקשר.'
    case 'table_count_missing':
      return 'יש להגדיר באתר כמות שולחנות תקינה לאירוע, ואז לשלוח שוב מספר שולחן. אנשי הקשר לא נוספו.'
    case 'imported':
      return `שולחן ${result.table}: נוספו ${result.added ?? 0}, כבר ברשימה ${result.duplicates ?? 0}, אנשי קשר לא תקינים או עם מספרים שונים ${result.invalid ?? 0}. ${result.tableFull ? 'השולחן מלא: ניתן לשבץ עד 10 אורחים. בחרו שולחן אחר ושלחו שוב את אנשי הקשר שלא נוספו. ' : ''}לא נשלחו הזמנות לאורחים.`
    case 'stopped':
      return 'החיבור הופסק. לחיבור מחדש היכנסו לאירוע באתר.'
    case 'invalid_code':
      return 'קוד החיבור אינו תקין או שפג תוקפו. פתחו קישור חדש מתוך האירוע באתר.'
    case 'not_connected':
    case 'unavailable':
      return 'אין אירוע פעיל מחובר. התחברו מחדש מתוך האירוע באתר.'
    case 'choose_table':
      return `בחרו מספר שולחן ושלחו שוב את אנשי הקשר. ${tableHint}`
    case 'cancelled':
      return `המעבר בוטל. ${tableHint}`
    case 'stale':
      return 'ההודעה ישנה מההודעה האחרונה שטופלה. בדקו את האירוע והשולחן ושלחו שוב.'
    default:
      return tableHint
  }
}

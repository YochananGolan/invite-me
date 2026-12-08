export interface InvitationSticker {
  id: string
  src: string
  label: string
}

const stickerLabels = [
  'הומר סימפסון',
  'פנדה',
  'לב אדום',
  'דמות עם כובע',
  'חתול',
  'הומר מחייך',
  'כלב',
  'אימוג׳י מפהק',
  'תינוק',
  'איש עם משקפיים',
  'צפרדע עם לבבות',
  'דמות מצוירת',
  'אריה',
  'חתול לבן',
  'איש בחולצה כחולה',
  'אימוג׳י קאובוי',
  'כלב עם כיתוב',
  'אימוג׳י מאוהב',
  'אימוג׳י שמח',
] as const

// These two Figma exports still contain an opaque white matte, so they cannot
// be offered as stickers until transparent originals are available.
const opaqueStickerIds = new Set(['sticker-01', 'sticker-06'])

export const invitationStickers: InvitationSticker[] = stickerLabels
  .map((label, index) => {
    const id = `sticker-${String(index + 1).padStart(2, '0')}`
    return { id, src: `/editor/stickers/${id}.png`, label }
  })
  .filter((sticker) => !opaqueStickerIds.has(sticker.id))

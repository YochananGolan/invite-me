import type { GuestRow } from './guest-row'
import { guestRepository } from './guest-repository'
import { MAX_TABLE_GUESTS, guestSeatCount, validTableNumber } from '@/domain/table-capacity'
import { normalizeGuestPhone } from '@/domain/guest-identity'
export { normalizeGuestPhone } from '@/domain/guest-identity'
import { ApiErrorKind, type ApiResult } from '@/services/shared/repository-result'

export interface GuestInput {
  fullName: string
  phone: string
  tableNumber: string
}

export function guestInputValidity(input: GuestInput): Record<keyof GuestInput, boolean> {
  return {
    fullName: Boolean(input.fullName.trim()),
    phone: /^0\d{9}$/.test(normalizeGuestPhone(input.phone)),
    tableNumber: !input.tableNumber.trim() || validTableNumber(input.tableNumber.trim()),
  }
}

export function isValidGuestInput(input: GuestInput): boolean {
  return Object.values(guestInputValidity(input)).every(Boolean)
}

export function listEventGuests(eventId: string): Promise<ApiResult<GuestRow[]>> {
  return guestRepository.listGuestsForEvent(eventId)
}

export function removeEventGuest(id: string): Promise<ApiResult<null>> {
  return guestRepository.deleteGuest(id)
}

function invalidGuestResult<T>(code: string): ApiResult<T> {
  return { ok: false, error: { kind: ApiErrorKind.Contract, code, message: 'Invalid guest.' } }
}

async function validateGuestChange(
  eventId: string,
  input: GuestInput,
  excludedId?: string,
): Promise<ApiResult<GuestRow[]>> {
  if (!eventId || !isValidGuestInput(input)) return invalidGuestResult('INVALID_GUEST')
  const result = await guestRepository.listGuestsForEvent(eventId)
  if (!result.ok) return result
  const phone = normalizeGuestPhone(input.phone)
  if (
    result.data.some(
      (guest) => guest.id !== excludedId && normalizeGuestPhone(guest.phone ?? '') === phone,
    )
  ) {
    return invalidGuestResult('DUPLICATE_GUEST')
  }
  const previous = result.data.find((guest) => guest.id === excludedId)
  const seats = result.data
    .filter((guest) => guest.id !== excludedId && guest.table_number === input.tableNumber.trim())
    .reduce((sum, guest) => sum + guestSeatCount(guest), 0)
  if (
    input.tableNumber.trim() &&
    (!previous || previous.table_number !== input.tableNumber.trim()) &&
    seats + (previous ? guestSeatCount(previous) : 1) > MAX_TABLE_GUESTS
  )
    return invalidGuestResult('TABLE_CAPACITY_EXCEEDED')
  return result
}

function guestInputPatch(input: GuestInput): {
  first_name: string
  last_name: string
  phone: string
  table_number: string | null
} {
  const parts = input.fullName.trim().split(/\s+/)
  return {
    first_name: parts[0] ?? '',
    last_name: parts.slice(1).join(' '),
    phone: normalizeGuestPhone(input.phone),
    table_number: input.tableNumber.trim() || null,
  }
}

export async function addEventGuest(
  eventId: string,
  input: GuestInput,
): Promise<ApiResult<GuestRow>> {
  const validation = await validateGuestChange(eventId, input)
  if (!validation.ok) return validation
  return guestRepository.createGuest({ event_id: eventId, ...guestInputPatch(input) })
}

/** Preserve the existing guest ID, RSVP response and invitation link when editing identity fields. */
export async function updateEventGuest(
  eventId: string,
  guestId: string,
  input: GuestInput,
): Promise<ApiResult<GuestRow>> {
  // Identity editing must not clear or move an existing seating assignment.
  const identityInput = { ...input, tableNumber: '' }
  const validation = await validateGuestChange(eventId, identityInput, guestId)
  if (!validation.ok) return validation
  if (!validation.data.some((guest) => guest.id === guestId))
    return invalidGuestResult('GUEST_NOT_FOUND')
  const { first_name, last_name, phone } = guestInputPatch(identityInput)
  return guestRepository.updateGuest(guestId, { first_name, last_name, phone })
}

/** Matches legacy's A=name, B=table, C=phone Excel contract. */
export async function parseGuestWorkbook(file: File): Promise<GuestInput[]> {
  return (await parseGuestImport(file)).map(({ fullName, phone, tableNumber }) => ({
    fullName,
    phone,
    tableNumber,
  }))
}

export interface GuestImportInput extends GuestInput {
  rowNumber: number
}

const MAX_IMPORT_BYTES = 2 * 1024 * 1024
export const MAX_IMPORT_ROWS = 5000
export const GUEST_FILE_HEADERS = ['שם מלא', 'מס׳ שולחן', 'טלפון'] as const

/** UTF-8 CSV is decoded explicitly so Hebrew and leading phone zeroes survive. */
export async function parseGuestImport(file: File): Promise<GuestImportInput[]> {
  if (!/\.(xlsx|xls|csv)$/i.test(file.name) || file.size > MAX_IMPORT_BYTES)
    throw new Error('Unsupported guest file')
  const XLSX = await import('xlsx-js-style')
  const buffer = await file.arrayBuffer()
  const workbook = /\.csv$/i.test(file.name)
    ? XLSX.read(new TextDecoder('utf-8', { fatal: true }).decode(buffer), {
        type: 'string',
        raw: true,
        sheetRows: MAX_IMPORT_ROWS + 2,
      })
    : XLSX.read(buffer, { type: 'array', sheetRows: MAX_IMPORT_ROWS + 2 })
  const firstSheetName = workbook.SheetNames[0]
  const firstSheet = firstSheetName ? workbook.Sheets[firstSheetName] : undefined
  if (!firstSheet || workbook.SheetNames.length !== 1)
    throw new Error('INVALID_GUEST_FILE_TEMPLATE')
  const rows = XLSX.utils.sheet_to_json<(string | number | undefined)[]>(firstSheet, {
    header: 1,
    raw: false,
    blankrows: true,
  })
  if (rows.length > MAX_IMPORT_ROWS + 1) throw new Error('Guest file is too large')
  const header = rows[0] ?? []
  if (
    header.length !== GUEST_FILE_HEADERS.length ||
    GUEST_FILE_HEADERS.some((label, index) => String(header[index] ?? '').trim() !== label) ||
    rows.some((row) => row.length > GUEST_FILE_HEADERS.length) ||
    (firstSheet['!ref'] && XLSX.utils.decode_range(firstSheet['!ref']).e.c > 2)
  ) {
    throw new Error('Use the guest template header and A=name, B=table, C=phone column order')
  }
  return rows
    .slice(1)
    .map((row, index) => ({
      rowNumber: index + 2,
      fullName: String(row[0] ?? '').trim(),
      tableNumber: String(row[1] ?? '').trim(),
      phone: String(row[2] ?? '').trim(),
    }))
    .filter((row) => row.fullName || row.phone || row.tableNumber)
}

export async function createGuestSampleWorkbook(guests?: readonly GuestRow[]): Promise<Blob> {
  const XLSX = await import('xlsx-js-style')
  const sheet = XLSX.utils.aoa_to_sheet([
    [...GUEST_FILE_HEADERS],
    ...(guests
      ? guests.map((guest) => [
          [guest.first_name, guest.last_name].filter(Boolean).join(' '),
          guest.table_number ?? '',
          guest.phone ?? '',
        ])
      : [['ישראל ישראלי', '1', '0501234567']]),
  ])
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, sheet, 'אורחים')
  const output = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer
  return new Blob([output], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}

import { guestRepository } from './guest-repository'
import { MAX_TABLE_GUESTS, guestSeatCount, validTableNumber } from '@/domain/table-capacity'
import {
  isValidGuestInput,
  normalizeGuestPhone,
  type GuestImportInput,
} from './guest-creation-service'
import type { GuestRow } from './guest-row'
import { ApiErrorKind, type ApiResult } from '@/services/shared/repository-result'

export type GuestImportStatus = 'ready' | 'invalid' | 'duplicate' | 'saved' | 'failed' | 'unknown'
export interface GuestImportRow extends GuestImportInput {
  status: GuestImportStatus
}
export interface GuestImportResult {
  rows: GuestImportRow[]
  guests: GuestRow[]
}

/** Keep original file row numbers even after deleting or correcting preview rows. */
export function validateGuestImport(
  rows: GuestImportInput[],
  existing: GuestRow[],
): GuestImportRow[] {
  const phones = new Set(
    existing.map((guest) => normalizeGuestPhone(guest.phone ?? '')).filter(Boolean),
  )
  const seats = new Map<string, number>()
  for (const guest of existing)
    if (guest.table_number)
      seats.set(guest.table_number, (seats.get(guest.table_number) ?? 0) + guestSeatCount(guest))
  return rows.map((row) => {
    if (!isValidGuestInput(row)) return { ...row, status: 'invalid' }
    const phone = normalizeGuestPhone(row.phone)
    if (phones.has(phone)) return { ...row, status: 'duplicate' }
    if (
      row.tableNumber.trim() &&
      (!validTableNumber(row.tableNumber.trim()) ||
        (seats.get(row.tableNumber.trim()) ?? 0) >= MAX_TABLE_GUESTS)
    )
      return { ...row, status: 'invalid' }
    phones.add(phone)
    if (row.tableNumber.trim())
      seats.set(row.tableNumber.trim(), (seats.get(row.tableNumber.trim()) ?? 0) + 1)
    return { ...row, status: 'ready' }
  })
}

export async function previewGuestImport(
  eventId: string,
  rows: GuestImportInput[],
): Promise<ApiResult<GuestImportRow[]>> {
  const existing = await guestRepository.listGuestsForEvent(eventId)
  if (!existing.ok) return existing
  return {
    ok: true,
    data: validateGuestImport(rows, existing.data),
  }
}

/** Re-read existing guests before every save batch; never retry an ambiguous write. */
export async function saveGuestImport(
  eventId: string,
  inputs: GuestImportInput[],
): Promise<ApiResult<GuestImportResult>> {
  const preview = await previewGuestImport(eventId, inputs)
  if (!preview.ok) return preview
  const guests: GuestRow[] = []
  const rows = preview.data
  for (const row of rows) {
    if (row.status !== 'ready') continue
    const parts = row.fullName.trim().split(/\s+/)
    try {
      const result = await guestRepository.createGuest({
        event_id: eventId,
        first_name: parts[0] ?? '',
        last_name: parts.slice(1).join(' '),
        phone: normalizeGuestPhone(row.phone),
        table_number: row.tableNumber.trim() || null,
      })
      if (result.ok) {
        row.status = 'saved'
        guests.push(result.data)
      } else {
        // PostgREST can surface a lost response as an unclassified error too.
        // Only an explicit authorization/SQL rejection proves no row was written.
        const definitelyRejected =
          result.error.kind === ApiErrorKind.Auth ||
          Boolean(result.error.code && /^(?:[0-9A-Z]{5}|PGRST\d+)$/.test(result.error.code))
        row.status = definitelyRejected ? 'failed' : 'unknown'
        if (row.status === 'unknown') break
      }
    } catch {
      row.status = 'unknown'
      break
    }
  }
  return { ok: true, data: { rows, guests } }
}

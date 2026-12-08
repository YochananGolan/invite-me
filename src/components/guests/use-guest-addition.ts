'use client'

import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
  type RefObject,
} from 'react'
import { he } from '@/i18n/he'
import { useToast } from '@/hooks/use-toast'
import type { GuestRow } from '@/services/guests/guest-row'
import {
  addEventGuest,
  listEventGuests,
  createGuestSampleWorkbook,
  isValidGuestInput,
  parseGuestImport,
  updateEventGuest,
  type GuestInput,
} from '@/services/guests/guest-creation-service'
import { saveGuestImport } from '@/services/guests/guest-import-service'

export type AddGuestMethod = 'manual' | 'excel' | 'whatsapp'
const t = he.guestCreation
const EMPTY_INPUT: GuestInput = { fullName: '', phone: '', tableNumber: '' }
export interface GuestAdditionController {
  eventId: string | null
  reloadGuests: () => Promise<boolean>
  method: AddGuestMethod | null
  setMethod: Dispatch<SetStateAction<AddGuestMethod | null>>
  input: GuestInput
  setInput: Dispatch<SetStateAction<GuestInput>>
  isSubmitting: boolean
  setIsSubmitting: Dispatch<SetStateAction<boolean>>
  message: string
  setMessage: Dispatch<SetStateAction<string>>
  fileInputRef: RefObject<HTMLInputElement | null>
  addManual: () => Promise<void>
  importExcel: (file: File) => Promise<void>
  downloadSample: () => Promise<void>
  editingGuestId: string | null
  editGuest: (guest: GuestRow) => void
  isImportUncertain: boolean
}
export function useGuestAddition(
  eventId: string | null,
  onAdded: (guests: GuestRow[]) => void,
  onUpdated?: (guest: GuestRow) => void,
  onReload?: (guests: GuestRow[]) => void,
): GuestAdditionController {
  const reloadGeneration = useRef(0)
  useEffect(() => {
    reloadGeneration.current += 1
    return () => {
      reloadGeneration.current += 1
    }
  }, [eventId])
  const toast = useToast()
  const [method, setMethod] = useState<AddGuestMethod | null>(null)
  const [input, setInput] = useState<GuestInput>(EMPTY_INPUT)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [message, setMessage] = useState('')
  const [editingGuestId, setEditingGuestId] = useState<string | null>(null)
  const pending = useRef(false)
  const [uncertainImportEventId, setUncertainImportEventId] = useState<string | null>(null)
  const isImportUncertain = eventId !== null && uncertainImportEventId === eventId
  const fileInputRef = useRef<HTMLInputElement>(null)
  const selectMethod: Dispatch<SetStateAction<AddGuestMethod | null>> = (next) => {
    if (pending.current) return
    const nextMethod = typeof next === 'function' ? next(method) : next
    setEditingGuestId(null)
    setInput(EMPTY_INPUT)
    setMessage(isImportUncertain && nextMethod === 'excel' ? t.importUnknown : '')
    setMethod(nextMethod)
  }
  const editGuest = (guest: GuestRow): void => {
    if (pending.current) return
    setEditingGuestId(guest.id)
    setInput({
      fullName: [guest.first_name, guest.last_name].filter(Boolean).join(' '),
      phone: guest.phone ?? '',
      tableNumber: '',
    })
    setMessage('')
    setMethod('manual')
  }
  const addManual = async (): Promise<void> => {
    if (pending.current) return
    if (!eventId || !isValidGuestInput(input)) {
      setMessage(t.validation)
      return
    }
    pending.current = true
    setIsSubmitting(true)
    try {
      const result = editingGuestId
        ? await updateEventGuest(eventId, editingGuestId, input)
        : await addEventGuest(eventId, input)
      if (!result.ok) {
        const code =
          result.error.message === 'TABLE_CAPACITY_EXCEEDED' ||
          result.error.message === 'INVALID_TABLE_NUMBER'
            ? result.error.message
            : result.error.code
        setMessage(
          code === 'DUPLICATE_GUEST'
            ? t.duplicate
            : code === 'TABLE_CAPACITY_EXCEEDED'
              ? t.tableFull
              : code === 'INVALID_TABLE_NUMBER'
                ? t.invalidTable
                : t.guestError,
        )
        return
      }
      if (editingGuestId) onUpdated?.(result.data)
      else onAdded([result.data])
      setInput(EMPTY_INPUT)
      setMethod(null)
      setMessage('')
      toast.success(editingGuestId ? t.updateSuccess : t.addSuccess)
      setEditingGuestId(null)
    } catch {
      toast.error(t.guestError)
    } finally {
      pending.current = false
      setIsSubmitting(false)
    }
  }

  const importExcel = async (file: File): Promise<void> => {
    if (!eventId || pending.current || isImportUncertain) return
    const generation = reloadGeneration.current
    pending.current = true
    setIsSubmitting(true)
    setMessage('')
    let didStartSaving = false
    try {
      const rows = await parseGuestImport(file)
      if (generation !== reloadGeneration.current) return
      if (!rows.length) {
        setMethod(null)
        toast.error(t.importNoValidGuests)
        return
      }
      // Validation/deduplication and saving happen in one pass, without a preview step.
      didStartSaving = true
      const result = await saveGuestImport(eventId, rows)
      if (generation !== reloadGeneration.current) return
      if (!result.ok) {
        setMessage(t.guestError)
        return
      }
      if (result.data.guests.length) onAdded(result.data.guests)
      const hasUnknown = result.data.rows.some((row) => row.status === 'unknown')
      const hasSaveFailure = result.data.rows.some(
        (row) => row.status === 'failed' || row.status === 'ready',
      )
      if (hasUnknown) setUncertainImportEventId(eventId)
      setMethod(null)
      setMessage('')
      if (hasUnknown) toast.error(t.importUnknown)
      else if (hasSaveFailure) toast.error(t.importPartialError)
      else if (result.data.guests.length) toast.success(t.importSuccess)
      else toast.error(t.importNoValidGuests)
    } catch {
      if (generation !== reloadGeneration.current) return
      if (didStartSaving) {
        setUncertainImportEventId(eventId)
        setMessage(t.importUnknown)
      } else toast.error(t.importError)
    } finally {
      pending.current = false
      setIsSubmitting(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const downloadSample = async (): Promise<void> => {
    try {
      const blob = await createGuestSampleWorkbook()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'meet-m-guests-sample.xlsx'
      link.click()
      URL.revokeObjectURL(url)
    } catch {
      setMessage(t.importError)
    }
  }

  return {
    eventId,
    reloadGuests: async () => {
      if (!eventId || !onReload) return true
      const generation = reloadGeneration.current
      const result = await listEventGuests(eventId)
      if (!result.ok || generation !== reloadGeneration.current) return false
      onReload(result.data)
      return true
    },
    method,
    setMethod: selectMethod,
    input,
    setInput,
    isSubmitting,
    setIsSubmitting,
    message,
    setMessage,
    fileInputRef,
    addManual,
    importExcel,
    downloadSample,
    editingGuestId,
    editGuest,
    isImportUncertain,
  }
}

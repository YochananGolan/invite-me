'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { he } from '@/i18n/he'
import {
  manageWhatsAppImport,
  type WhatsAppImportStatus,
} from '@/services/guests/whatsapp-import-service'

const t = he.whatsappImport
export interface WhatsAppImportController {
  status: WhatsAppImportStatus | null
  isBusy: boolean
  message: string
  run: (action: 'connect' | 'status' | 'disconnect') => Promise<void>
}
export function useWhatsAppImport(
  eventId: string | null,
  onRefresh?: () => Promise<boolean>,
): WhatsAppImportController {
  const [status, setStatus] = useState<WhatsAppImportStatus | null>(null)
  const [isBusy, setIsBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [expiresAt, setExpiresAt] = useState(0)
  const pending = useRef(false),
    generation = useRef(0)
  const refreshRef = useRef(onRefresh)
  useEffect(() => {
    refreshRef.current = onRefresh
  }, [onRefresh])
  useEffect(() => {
    generation.current += 1
    setStatus(null)
    setMessage('')
    setExpiresAt(0)
    setIsBusy(false)
    pending.current = false
    return () => {
      generation.current += 1
    }
  }, [eventId])
  const run = useCallback(
    async (action: 'connect' | 'status' | 'disconnect'): Promise<void> => {
      if (!eventId || pending.current) return
      pending.current = true
      setIsBusy(true)
      setMessage('')
      if (action === 'connect')
        setStatus((previous) => (previous ? { ...previous, requiresPhone: false } : null))
      const current = generation.current
      try {
        const result = await manageWhatsAppImport(eventId, action)
        if (current !== generation.current) return
        if (!result.ok) {
          setMessage(t.error)
          return
        }
        setStatus((previous) =>
          action === 'status' ? { ...previous, ...result.data } : result.data,
        )
        if (action !== 'status') setExpiresAt(result.data.connectUrl ? Date.now() + 86_400_000 : 0)
        if (action === 'disconnect') setMessage(t.disconnected)
        if (action === 'status' && refreshRef.current) {
          const refreshed = await refreshRef.current()
          if (current === generation.current && !refreshed) setMessage(t.refreshError)
        }
      } catch {
        if (current === generation.current) setMessage(t.error)
      } finally {
        if (current === generation.current) {
          pending.current = false
          setIsBusy(false)
        }
      }
    },
    [eventId],
  )
  useEffect(() => {
    // Deferring until after setup avoids issuing two codes during Strict Mode's effect replay.
    const timer = setTimeout(() => void run('connect'), 0)
    return () => clearTimeout(timer)
  }, [run])
  useEffect(() => {
    if (!expiresAt) return
    const timer = setTimeout(
      () => {
        setStatus((previous) => (previous ? { ...previous, connectUrl: undefined } : null))
        setExpiresAt(0)
        setMessage(t.expired)
        void run('connect')
      },
      Math.max(0, expiresAt - Date.now()),
    )
    return () => clearTimeout(timer)
  }, [expiresAt, run])
  useEffect(() => {
    const refresh = (): void => {
      if (document.visibilityState === 'visible') void run('status')
    }
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [run])
  return { status, isBusy, message, run }
}

'use client'

import { useEffect, useRef, type RefObject } from 'react'

const HISTORY_GUARD = '__meetEditorExitGuard'
interface HistoryGuard {
  url: string
  hasPreviousPage: boolean
}

/** Same-document Back needs a history guard; beforeunload covers document exits. */
export function useEditorExitGuard(
  isEnabled: boolean,
  isLeavingRef: RefObject<boolean>,
  onBrowserBack: () => void,
): { leaveViaBrowserBack: () => boolean; cancelBrowserBack: () => void } {
  const pendingBackRef = useRef(false)
  const metadataRef = useRef<HistoryGuard | null>(null)
  const callbackRef = useRef(onBrowserBack)
  callbackRef.current = onBrowserBack

  useEffect(() => {
    if (!isEnabled) return
    const url = window.location.href
    const existing = window.history.state?.[HISTORY_GUARD] as HistoryGuard | undefined
    const metadata =
      existing?.url === url ? existing : { url, hasPreviousPage: window.history.length > 1 }
    metadataRef.current = metadata
    // Preserve Next's history metadata and reuse the entry across Strict Mode/reloads.
    if (existing?.url !== url)
      window.history.pushState({ ...window.history.state, [HISTORY_GUARD]: metadata }, '', url)

    const warnBeforeUnload = (event: BeforeUnloadEvent): void => {
      if (isLeavingRef.current) return
      event.preventDefault()
      event.returnValue = true
    }
    const onPopState = (event: PopStateEvent): void => {
      if (isLeavingRef.current) return
      // Keep the editor mounted before Next handles the traversed history entry.
      event.stopImmediatePropagation()
      window.history.pushState({ ...event.state, [HISTORY_GUARD]: metadata }, '', url)
      pendingBackRef.current = true
      callbackRef.current()
    }
    window.addEventListener('beforeunload', warnBeforeUnload)
    window.addEventListener('popstate', onPopState, true)
    return () => {
      window.removeEventListener('beforeunload', warnBeforeUnload)
      window.removeEventListener('popstate', onPopState, true)
    }
  }, [isEnabled, isLeavingRef])

  const leaveViaBrowserBack = (): boolean => {
    if (!pendingBackRef.current || !metadataRef.current?.hasPreviousPage) return false
    pendingBackRef.current = false
    // Skip the duplicate guard entry and return to the actual preceding page.
    window.history.go(-2)
    return true
  }
  return {
    leaveViaBrowserBack,
    cancelBrowserBack: () => {
      pendingBackRef.current = false
    },
  }
}

'use client'

import { useCallback, useSyncExternalStore } from 'react'

/**
 * useMediaQuery — subscribe to a CSS media query and re-render on changes.
 *
 * Used by the auth modal to pick the desktop (centered modal) vs mobile
 * (full-screen panel / bottom-sheet) surface. SSR-safe: the server snapshot is
 * always `false`, so the first client paint hydrates from the real
 * `matchMedia` result without a mismatch warning crash (the one-frame
 * correction is acceptable here — the modal is a client-only surface).
 *
 * Implemented with `useSyncExternalStore` to match the project's store-based
 * hook convention (see `use-toast.ts`) and avoid an effect + state pair.
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
        return () => {}
      }
      const mql = window.matchMedia(query)
      mql.addEventListener('change', onChange)
      return () => mql.removeEventListener('change', onChange)
    },
    [query],
  )

  const getSnapshot = useCallback(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false
    }
    return window.matchMedia(query).matches
  }, [query])

  // Server render has no viewport; default to the mobile-first `false` branch.
  const getServerSnapshot = useCallback(() => false, [])

  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}

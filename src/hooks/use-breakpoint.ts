'use client'

import { useMediaQuery } from '@/hooks/use-media-query'

/**
 * useBreakpoint — named, SSR-safe responsive flags for the single product
 * desktop/mobile switch point (md = 768px).
 *
 * Built on top of the `useMediaQuery` primitive (kept as the low-level store),
 * so it inherits the same SSR behaviour: the server snapshot is mobile-first
 * (`isDesktop = false`, `isMobile = true`) and the first client paint hydrates
 * from the real `matchMedia` result, re-rendering on `change`.
 *
 * The 768px boundary is defined once here (MD_QUERY) and is tied to the
 * `--breakpoint-md` token in globals.css and the auth modal's existing
 * `(min-width: 768px)` query — the magic string lives in exactly one place.
 * See docs/responsive-foundation.md.
 */

// Single source of truth for the product desktop/mobile line (= --breakpoint-md
// = 768px). Do not inline this string elsewhere.
export const MD_QUERY = '(min-width: 768px)' as const

export interface Breakpoint {
  /** Viewport is at or above the md (768px) product desktop line. */
  isDesktop: boolean
  /** Viewport is below the md (768px) product desktop line. */
  isMobile: boolean
}

export function useBreakpoint(): Breakpoint {
  const isDesktop = useMediaQuery(MD_QUERY)
  return { isDesktop, isMobile: !isDesktop }
}

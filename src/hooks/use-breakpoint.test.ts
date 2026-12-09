import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { MD_QUERY, useBreakpoint } from './use-breakpoint'

/**
 * jsdom has no `matchMedia`, so install a controllable fake that reports the
 * current match for MD_QUERY and lets a test flip it and dispatch `change`
 * (mirroring the real MediaQueryList the hook subscribes to via
 * useSyncExternalStore). The hook keys everything off the single 768px line.
 */
type ChangeListener = () => void

function installMatchMedia(initialMatches: boolean): {
  setMatches: (next: boolean) => void
} {
  let matches = initialMatches
  const listeners = new Set<ChangeListener>()

  const matchMedia = vi.fn((query: string) => ({
    matches: query === MD_QUERY ? matches : false,
    media: query,
    addEventListener: (_event: 'change', listener: ChangeListener) => {
      listeners.add(listener)
    },
    removeEventListener: (_event: 'change', listener: ChangeListener) => {
      listeners.delete(listener)
    },
  }))

  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: matchMedia,
  })

  return {
    setMatches: (next: boolean) => {
      matches = next
      for (const listener of listeners) listener()
    },
  }
}

afterEach(() => {
  vi.restoreAllMocks()
  // Drop the fake so a later test does not inherit it.
  Reflect.deleteProperty(window, 'matchMedia')
})

describe('useBreakpoint', () => {
  it('reports desktop when the viewport is at or above 768px', () => {
    installMatchMedia(true)

    const { result } = renderHook(() => useBreakpoint())

    expect(result.current.isDesktop).toBe(true)
    expect(result.current.isMobile).toBe(false)
  })

  it('reports mobile when the viewport is below 768px', () => {
    installMatchMedia(false)

    const { result } = renderHook(() => useBreakpoint())

    expect(result.current.isDesktop).toBe(false)
    expect(result.current.isMobile).toBe(true)
  })

  it('re-renders when the media query match flips', () => {
    const media = installMatchMedia(false)

    const { result } = renderHook(() => useBreakpoint())
    expect(result.current.isMobile).toBe(true)

    act(() => {
      media.setMatches(true)
    })

    expect(result.current.isDesktop).toBe(true)
    expect(result.current.isMobile).toBe(false)
  })
})

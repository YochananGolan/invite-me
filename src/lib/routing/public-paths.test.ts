import { describe, expect, it } from 'vitest'

import { GUARD_REDIRECT_TARGET, PUBLIC_PATHS, isPublicPath } from './public-paths'

/**
 * The public allowlist is the SINGLE decision table. These assert the EXACT
 * public set (1:1 with legacy + the two owner overrides) and that a sample
 * protected path is NOT public. If this set ever drifts, the guard's behavior
 * drifts — so the exact membership is pinned here.
 */
describe('isPublicPath — static allowlist', () => {
  it.each([
    ['/', 'home (legacy publicPaths)'],
    ['/terms', 'terms (legacy publicPaths)'],
    ['/verify-email', 'verify-email (legacy publicPaths)'],
    ['/contact', 'contact (owner override: public)'],
    ['/prices', 'marketing prices (owner: public SEO)'],
    ['/blog', 'marketing blog (owner: public SEO)'],
    ['/management-tools', 'marketing management-tools (owner: public SEO)'],
    ['/guides', 'marketing guides (owner: public SEO)'],
    ['/auth/callback', 'OAuth code-exchange landing (reachable without a session)'],
  ])('classifies %s as PUBLIC — %s', (pathname) => {
    expect(isPublicPath(pathname)).toBe(true)
  })

  it('exposes exactly the agreed static public set (no silent additions)', () => {
    expect(Object.values(PUBLIC_PATHS).sort()).toEqual(
      [
        '/',
        '/auth/callback',
        '/blog',
        '/contact',
        '/guides',
        '/management-tools',
        '/prices',
        '/terms',
        '/verify-email',
      ].sort(),
    )
  })
})

describe('isPublicPath — guest RSVP route', () => {
  it.each([
    '/evt-123/guest-456',
    '/00000000-0000-0000-0000-000000000000/11111111-1111-1111-1111-111111111111',
  ])('classifies the exactly-two-segment guest route %s as PUBLIC', (pathname) => {
    expect(isPublicPath(pathname)).toBe(true)
  })

  it.each([
    '/abc/def/extra', // 3 segments — NOT the guest route shape
    '/a/b/c/d',
  ])('classifies a three-plus-segment path %s as PROTECTED (not a guest route)', (pathname) => {
    expect(isPublicPath(pathname)).toBe(false)
  })
})

describe('isPublicPath — protected paths', () => {
  it.each([
    '/dashboard',
    '/rsvp',
    '/archive-past',
    '/check-past',
    '/debug-event',
    '/some-unknown-top-level',
  ])('classifies the single-segment non-allowlisted path %s as PROTECTED', (pathname) => {
    expect(isPublicPath(pathname)).toBe(false)
  })
})

describe('GUARD_REDIRECT_TARGET', () => {
  it('is always the literal "/" (no destination capture)', () => {
    expect(GUARD_REDIRECT_TARGET).toBe('/')
  })
})

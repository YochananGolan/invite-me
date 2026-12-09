import { describe, expect, it } from 'vitest'

import { resolveGuard, type GuardDecision } from './resolve-guard'

/**
 * The pure guard decision — the unit the layout wraps. Mirrors legacy
 * `if (!session && !isPublicPath) router.replace('/')`:
 *  - public path            → allow (regardless of session)
 *  - protected + session     → allow
 *  - protected + NO session  → redirect to `/` (always `/`, no destination)
 */
describe('resolveGuard', () => {
  it('allows a public path even with NO session', () => {
    expect(resolveGuard('/', false)).toEqual<GuardDecision>({ action: 'allow' })
    expect(resolveGuard('/terms', false)).toEqual<GuardDecision>({ action: 'allow' })
    expect(resolveGuard('/contact', false)).toEqual<GuardDecision>({ action: 'allow' })
    expect(resolveGuard('/guides', false)).toEqual<GuardDecision>({ action: 'allow' })
  })

  it('allows the public guest RSVP route with NO session', () => {
    expect(resolveGuard('/evt-123/guest-456', false)).toEqual<GuardDecision>({ action: 'allow' })
  })

  it('allows a protected path WITH a valid session', () => {
    expect(resolveGuard('/dashboard', true)).toEqual<GuardDecision>({ action: 'allow' })
  })

  it('redirects a protected path with NO session', () => {
    expect(resolveGuard('/dashboard', false)).toEqual<GuardDecision>({
      action: 'redirect',
      to: '/',
    })
  })

  it('ALWAYS redirects to "/" — never captures or restores a destination', () => {
    for (const protectedPath of [
      '/dashboard',
      '/rsvp',
      '/archive-past',
      '/check-past',
      '/tutorials',
      '/help',
    ]) {
      const decision = resolveGuard(protectedPath, false)
      expect(decision.action).toBe('redirect')
      if (decision.action === 'redirect') {
        // The target is the literal "/", with no query/returnTo/next encoding.
        expect(decision.to).toBe('/')
        expect(decision.to).not.toContain('?')
        expect(decision.to).not.toContain('redirect')
        expect(decision.to).not.toContain('returnTo')
        expect(decision.to).not.toContain(encodeURIComponent(protectedPath))
      }
    }
  })
})

import { describe, expect, it } from 'vitest'

import { AuthStatus, isSignedIn, type AuthState } from './auth-state'

/**
 * Pure state-model tests (node project). The state machine is a `const` object
 * (no magic strings) and `isSignedIn` is the guard a future route guard (M1-08)
 * will consume.
 */
describe('AuthStatus', () => {
  it('exposes the five explicit states', () => {
    expect(AuthStatus).toEqual({
      Initialising: 'initialising',
      SignedOut: 'signedOut',
      Authenticating: 'authenticating',
      SignedIn: 'signedIn',
      Error: 'error',
    })
  })
})

describe('isSignedIn', () => {
  it('is true only when the status is signedIn AND a user is present', () => {
    const signedIn: AuthState = {
      status: AuthStatus.SignedIn,
      user: { id: 'u1', email: 'a@b.com' },
      error: null,
    }
    expect(isSignedIn(signedIn)).toBe(true)
  })

  it('is false when signedIn but the user is missing', () => {
    const incomplete: AuthState = { status: AuthStatus.SignedIn, user: null, error: null }
    expect(isSignedIn(incomplete)).toBe(false)
  })

  it('is false for every non-signedIn status', () => {
    for (const status of [
      AuthStatus.Initialising,
      AuthStatus.SignedOut,
      AuthStatus.Authenticating,
      AuthStatus.Error,
    ]) {
      expect(isSignedIn({ status, user: null, error: null })).toBe(false)
    }
  })
})

'use client'

import { useSyncExternalStore } from 'react'

import {
  getAuthServerSnapshot,
  getAuthSnapshot,
  requestPasswordReset,
  signInWithEmail,
  signInWithFacebook,
  signInWithGoogle,
  signOut,
  signUpWithEmail,
  sendPhoneOtp,
  verifyPhoneOtp,
  completePhoneProfile,
  subscribe,
} from './auth-store'
import type { AuthActionResult, SignInEmailResult, SignUpInput } from './auth-store'
import type { AuthState } from './auth-state'

/**
 * React hook over the single auth store. Components read session state from
 * HERE (never from Supabase or localStorage directly). Subscribing lazily
 * triggers the store's one-time session restore + `onAuthStateChange`
 * subscription (see auth-store.ts), so the first consumer wires the authority.
 *
 * The React layer is deliberately thin and lives in its own `'use client'`
 * module so the framework-free store (and its synchronous token accessor) stay
 * importable from non-React code such as `src/lib/api/token.ts`.
 */
export interface UseAuthResult extends AuthState {
  readonly signInWithEmail: (email: string) => Promise<SignInEmailResult>
  readonly signInWithGoogle: (next?: string) => Promise<AuthActionResult>
  readonly signInWithFacebook: () => Promise<AuthActionResult>
  readonly signUpWithEmail: (input: SignUpInput) => Promise<AuthActionResult>
  readonly requestPasswordReset: (email: string, redirectTo?: string) => Promise<AuthActionResult>
  readonly signOut: () => Promise<AuthActionResult>
  readonly sendPhoneOtp: (
    phone: string,
    options?: { fullName?: string; isRegister?: boolean },
  ) => Promise<AuthActionResult>
  readonly verifyPhoneOtp: (phone: string, code: string) => Promise<AuthActionResult>
  readonly completePhoneProfile: (fullName: string) => Promise<AuthActionResult>
}

export function useAuth(): UseAuthResult {
  const state = useSyncExternalStore(subscribe, getAuthSnapshot, getAuthServerSnapshot)

  return {
    ...state,
    signInWithEmail,
    signInWithGoogle,
    signInWithFacebook,
    signUpWithEmail,
    requestPasswordReset,
    signOut,
    sendPhoneOtp,
    verifyPhoneOtp,
    completePhoneProfile,
  }
}

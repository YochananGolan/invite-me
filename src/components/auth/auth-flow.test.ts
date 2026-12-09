import { describe, expect, it } from 'vitest'

import {
  AuthStep,
  AuthTab,
  isCompleteOtp,
  isValidFullName,
  isValidPhone,
  normalizePhone,
  OTP_LENGTH,
} from './auth-flow'

describe('auth-flow helpers', () => {
  it('exposes the supported tabs and steps without magic values', () => {
    expect(AuthTab.Register).toBe('register')
    expect(AuthTab.SignIn).toBe('signIn')
    expect(AuthStep.Entry).toBe('entry')
    expect(AuthStep.Otp).toBe('otp')
    expect(AuthStep.FullName).toBe('fullName')
    expect(OTP_LENGTH).toBe(6)
  })

  it.each([
    ['050-123-4567', '0501234567'],
    ['(050) 123 4567', '0501234567'],
    ['0501234567', '0501234567'],
  ])('normalizes %s to %s', (raw, expected) => {
    expect(normalizePhone(raw)).toBe(expected)
  })

  it.each(['0501234567', '501234567', '05 0123 4567'])(
    'accepts a valid Israeli mobile format: %s',
    (phone) => {
      expect(isValidPhone(phone)).toBe(true)
    },
  )

  it.each(['0412345678', '050123456', '05012345678', ''])(
    'rejects an invalid Israeli mobile format: %s',
    (phone) => {
      expect(isValidPhone(phone)).toBe(false)
    },
  )

  it.each([
    ['123456', true],
    ['12345', false],
    ['1234567', false],
    ['12a456', false],
  ])('checks whether %s is a complete OTP', (code, expected) => {
    expect(isCompleteOtp(code)).toBe(expected)
  })

  it('requires non-whitespace content for a full name', () => {
    expect(isValidFullName('דנה כהן')).toBe(true)
    expect(isValidFullName('   ')).toBe(false)
    expect(isValidFullName('')).toBe(false)
  })
})

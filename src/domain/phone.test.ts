import { describe, expect, it } from 'vitest'

import { toE164Israel } from './phone'

describe('toE164Israel', () => {
  it('converts the local trunk form (0501234567) to +972', () => {
    expect(toE164Israel('0501234567')).toBe('+972501234567')
  })

  it('strips spaces, dashes and parentheses before converting', () => {
    expect(toE164Israel('050-123 4567')).toBe('+972501234567')
    expect(toE164Israel('(050) 1234567')).toBe('+972501234567')
  })

  it('keeps an already-international number (972…) and re-prefixes +', () => {
    expect(toE164Israel('972501234567')).toBe('+972501234567')
  })

  it('normalizes a +972 number (digits only, single +)', () => {
    expect(toE164Israel('+972 50 123 4567')).toBe('+972501234567')
  })

  it('treats a number with no leading 0 and no country code as a national number', () => {
    expect(toE164Israel('501234567')).toBe('+972501234567')
  })
})

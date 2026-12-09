import { describe, expect, it } from 'vitest'
import { hasPaidEventPackage } from './payment-access'

describe('saved invitation package', () => {
  const event = { selected_plan: 'basic', allowed_guests: 50 }

  it('accepts a saved paid package without a transaction lookup', () => {
    expect(hasPaidEventPackage(event, false)).toBe(true)
  })

  it('rejects purchases lacking a base package or its quota', () => {
    expect(hasPaidEventPackage({ ...event, selected_plan: null }, false)).toBe(false)
    expect(hasPaidEventPackage({ ...event, selected_plan: 'addon' }, false)).toBe(false)
    expect(hasPaidEventPackage({ ...event, allowed_guests: 49 }, false)).toBe(false)
  })

  it('keeps test packages separate from real sending and purchases', () => {
    const testEvent = { ...event, event_details: { provider_test_payment: true } }
    expect(hasPaidEventPackage(testEvent, false)).toBe(false)
    expect(hasPaidEventPackage(testEvent, true)).toBe(true)
  })
})

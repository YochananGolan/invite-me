import { describe, expect, it } from 'vitest'
import { findInvitationPlan, INVITATION_PLANS } from './plans'

describe('invitation plans', () => {
  it('should use the owner-approved Figma message counts and ILS prices', () => {
    expect(INVITATION_PLANS.map(({ messages, price }) => [messages, price])).toEqual([
      [50, 49],
      [200, 149],
      [350, 199],
      [500, 259],
      [100, 99],
    ])
  })

  it('should reject an unknown client plan identifier', () => {
    expect(findInvitationPlan('unlimited')).toBeUndefined()
    expect(findInvitationPlan('basic')?.price).toBe(49)
  })
})

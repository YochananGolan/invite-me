import { describe, expect, it } from 'vitest'
import { makeGuest } from '@/test/fixtures/guest-list'
import { filterGuestList, guestMeals, guestName } from './guest-list'

describe('guest list', () => {
  it('filters each meal report by adult and child counts without treating it as an RSVP value', () => {
    const guests = [
      makeGuest('veg', { veg_children: 1, status: 'approved' }),
      makeGuest('glatt', { glatt_adults: 2 }),
      makeGuest('celiac', { celiac_children: 1 }),
      makeGuest('allergy', { allergy_note: 'Test note' }),
    ]
    for (const [filter, id] of [
      ['vegetarian', 'veg'],
      ['glatt', 'glatt'],
      ['celiac', 'celiac'],
      ['allergy', 'allergy'],
    ] as const) {
      expect(filterGuestList(guests, filter, '').map((guest) => guest.id)).toEqual([id])
    }
    expect(filterGuestList(guests, 'vegetarian', 'missing')).toEqual([])
  })
  it('sorts numeric and mixed tables, puts unassigned last, and preserves source order', () => {
    const guests = [
      makeGuest('ten', { table_number: '10' }),
      makeGuest('none', { table_number: null }),
      makeGuest('two', { table_number: '2' }),
      makeGuest('named', { table_number: 'אולם' }),
    ]
    expect(filterGuestList(guests, 'all', '').map((g) => g.id)).toEqual([
      'two',
      'ten',
      'named',
      'none',
    ])
    expect(guests[0]?.id).toBe('ten')
  })
  it('searches mixed Hebrew/Latin names and formatted phones, without treating letters as phone queries', () => {
    const guests = [
      makeGuest('a', { first_name: 'דנה', last_name: 'Guest2', phone: '050-000-0012' }),
      makeGuest('b'),
    ]
    expect(filterGuestList(guests, 'all', '  דנה Guest2 ').map((g) => g.id)).toEqual(['a'])
    expect(filterGuestList(guests, 'all', 'guest2').map((g) => g.id)).toEqual(['a'])
    expect(filterGuestList(guests, 'all', '050 000 0012').map((g) => g.id)).toEqual(['a'])
    expect(filterGuestList(guests, 'all', 'missing2')).toEqual([])
  })
  it('combines status and text filters, treating missing status as pending', () => {
    const guests = [
      makeGuest('a', { status: 'approved' }),
      makeGuest('b', { status: 'rejected' }),
      makeGuest('c', { status: null }),
    ]
    expect(filterGuestList(guests, 'approved', 'Test').map((g) => g.id)).toEqual(['a'])
    expect(filterGuestList(guests, 'pending', '').map((g) => g.id)).toEqual(['c'])
    expect(filterGuestList(guests, 'rejected', '').map((g) => g.id)).toEqual(['b'])
  })
  it('sums adult/child meals and handles nullable legacy fields', () => {
    const guest = makeGuest('a', {
      first_name: null,
      last_name: null,
      veg_adults: 2,
      veg_children: 1,
      allergy_adults: null,
      allergy_children: 1,
    })
    expect(guestName(guest)).toBe('')
    expect(guestMeals(guest)).toEqual([3, 0, 0, 1])
  })
})

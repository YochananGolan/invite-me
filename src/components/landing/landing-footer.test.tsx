import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import userEvent from '@testing-library/user-event'

import { LandingFooter } from './landing-footer'
import { he } from '@/i18n/he'

describe('LandingFooter navigation', () => {
  it('opens the shared terms document from the footer and returns focus after closing', async () => {
    const user = userEvent.setup()
    render(<LandingFooter />)
    const trigger = screen.getByRole('button', { name: he.footer.linkGroups[2].links[4].label })
    await user.click(trigger)
    expect(
      screen.getByRole('dialog', { name: he.auth.screens.register.consentLink }),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '14. יצירת קשר' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })
  it('links the information items to existing public routes', () => {
    render(<LandingFooter />)
    for (const [name, href] of [
      [he.footer.linkGroups[2].links[0].label, '/management-tools'],
      [he.footer.linkGroups[2].links[1].label, '/prices'],
      [he.footer.linkGroups[2].links[2].label, '/blog'],
      [he.footer.linkGroups[2].links[3].label, '/contact'],
    ]) {
      expect(screen.getByRole('link', { name })).toHaveAttribute('href', href)
    }
    const terms = he.footer.linkGroups[2].links[4].label
    expect(screen.getByText(terms)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: terms })).not.toBeInTheDocument()
  })

  it('passes canonical event types into the existing template selection flow', () => {
    render(<LandingFooter />)
    const eventTypes = ['חתונה', 'חינה', 'בריתה', 'בר מצווה', 'יום הולדת']
    for (const [index, link] of he.footer.linkGroups[1].links.entries()) {
      expect(screen.getByRole('link', { name: link.label })).toHaveAttribute(
        'href',
        `/create?type=${encodeURIComponent(eventTypes[index] ?? '')}`,
      )
    }
  })

  it('routes business categories to business events and bachelor parties to the chooser', () => {
    render(<LandingFooter />)
    for (const link of he.footer.linkGroups[0].links) {
      expect(screen.getByRole('link', { name: link.label })).toHaveAttribute(
        'href',
        link.id === 'bachelor'
          ? '/#event-types'
          : `/create?type=${encodeURIComponent('אירוע עסקי')}`,
      )
    }
    expect(screen.getAllByRole('link').every((link) => link.getAttribute('href') !== '#')).toBe(
      true,
    )
  })
})

import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { PricesPage } from './prices-page'

describe('PricesPage', () => {
  it('renders the localized prices sections and package rows', () => {
    render(<PricesPage />)

    expect(screen.getByRole('heading', { name: 'מחירים', level: 1 })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'החבילות שלנו' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'מה כוללים החבילות שלנו' })).toBeInTheDocument()
    expect(screen.getByText('50 הודעות')).toBeInTheDocument()
    expect(screen.getByText('49 ₪')).toBeInTheDocument()
    expect(screen.getByText('כניסה לאירוע עם קוד QR')).toBeInTheDocument()
  })

  it('keeps the page RTL and uses local image and SVG assets', () => {
    const { container } = render(<PricesPage />)

    const page = screen.getByRole('region', { name: 'מחירים' }).parentElement
    const image = screen.getByRole('img', { name: 'תצוגת הזמנה באירוע' })
    const checkIcons = container.querySelectorAll('img[src*="/prices/check.svg"]')

    expect(page).toHaveAttribute('dir', 'rtl')
    expect(decodeURIComponent(image.getAttribute('src') ?? '')).toContain(
      '/prices/prices-photo.png',
    )
    expect(checkIcons).toHaveLength(12)
    expect(checkIcons[0]).toHaveAttribute('src', '/prices/check.svg')
  })

  // STRUCTURE assertions for the FEAT-002 Figma deltas (jsdom reads the class
  // list only; Playwright proves the rendered 14px/18px sizes). Guards the
  // responsive section headings and the single-column-mobile included list.
  it('sizes both section headings 14px mobile / 18px desktop and keeps 5 plan rows', () => {
    const { container } = render(<PricesPage />)

    const plansHeading = screen.getByRole('heading', { name: 'החבילות שלנו' })
    const includedHeading = screen.getByRole('heading', { name: 'מה כוללים החבילות שלנו' })

    for (const heading of [plansHeading, includedHeading]) {
      expect(heading.className).toContain('text-sm')
      expect(heading.className).toContain('md:text-lg')
    }

    expect(container.querySelectorAll('tbody tr')).toHaveLength(5)

    const includedList = includedHeading.parentElement?.querySelector('ul')
    expect(includedList?.className).toContain('grid-cols-1')
    expect(includedList?.className).toContain('min-[75rem]:grid-cols-2')
  })
})

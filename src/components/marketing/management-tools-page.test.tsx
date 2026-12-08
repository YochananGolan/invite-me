import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { ManagementToolsPage } from './management-tools-page'

describe('ManagementToolsPage', () => {
  it('renders the localized heading, image and all management tools', () => {
    render(<ManagementToolsPage />)

    expect(screen.getByRole('heading', { name: 'כלי ניהול', level: 1 })).toBeInTheDocument()
    expect(
      screen.getByRole('img', { name: 'תצוגת מערכת לניהול הזמנות ואורחים' }),
    ).toBeInTheDocument()

    expect(screen.getByText('הזמנות מעוצבות')).toBeInTheDocument()
    expect(screen.getByText('שליחה אוטומטית')).toBeInTheDocument()
    expect(screen.getByText('ב Whatsapp או SMS')).toBeInTheDocument()
    expect(screen.getByText('מעקב אישורי')).toBeInTheDocument()
    expect(screen.getByText('דוחות בזמן אמת')).toBeInTheDocument()
    expect(screen.getByText('ניהול')).toBeInTheDocument()
    expect(screen.getByText('מפת אזור האירוע')).toBeInTheDocument()
    expect(screen.getByText('שמירת ארכיון')).toBeInTheDocument()
    expect(screen.getByText('ניהול העדפות')).toBeInTheDocument()
  })

  it('keeps the content in an RTL landmark and uses local media', () => {
    render(<ManagementToolsPage />)

    const section = screen.getByRole('region', { name: 'כלי ניהול' })
    const page = section.parentElement
    const image = screen.getByRole('img', { name: 'תצוגת מערכת לניהול הזמנות ואורחים' })

    expect(page).toHaveAttribute('dir', 'rtl')
    expect(decodeURIComponent(image.getAttribute('src') ?? '')).toContain(
      '/management-tools/management-tools-photo.png',
    )
  })

  it('keeps desktop rings and uses the exact 50px mobile stroke geometry', () => {
    const { container } = render(<ManagementToolsPage />)

    const rings = container.querySelectorAll('svg[viewBox="0 0 90 90"] circle')
    expect(rings).toHaveLength(9)

    const ring = rings[0]
    expect(ring).toHaveAttribute('stroke', '#e0e0e0')
    expect(ring).toHaveAttribute('stroke-width', '5')

    const mobileRings = container.querySelectorAll('svg[viewBox="0 0 50 50"] circle')
    expect(mobileRings).toHaveLength(9)
    for (const mobileRing of mobileRings) {
      expect(mobileRing).toHaveAttribute('r', '23.5')
      expect(mobileRing).toHaveAttribute('stroke-width', '3')
      expect(mobileRing).toHaveAttribute('stroke-dasharray', '1 4')
    }
  })
})

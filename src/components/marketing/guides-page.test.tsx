import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { GuidesPage } from './guides-page'

describe('GuidesPage', () => {
  it('mounts the selected player with autoplay and removes it when closed', async () => {
    const user = userEvent.setup()
    render(<GuidesPage />)
    expect(screen.queryByTitle('Big Buck Bunny')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Big Buck Bunny/ }))
    expect(screen.getByRole('dialog', { name: 'Big Buck Bunny' })).toBeInTheDocument()
    expect(screen.getByTitle('Big Buck Bunny')).toHaveAttribute(
      'src',
      'https://www.youtube.com/embed/YE7VzlLtp-4?autoplay=1&playsinline=1&rel=0',
    )
    await user.keyboard('{Escape}')
    expect(screen.queryByTitle('Big Buck Bunny')).not.toBeInTheDocument()
  })
  it('renders the localized title and four configured YouTube videos', () => {
    render(<GuidesPage />)

    expect(
      screen.getByRole('heading', { name: 'סרטוני הדרכה - מערכת הזמנות לאירועים', level: 1 }),
    ).toBeInTheDocument()
    expect(
      screen.getAllByRole('button', { name: /סרטון הדרכה על יצירת הזמנה מעוצבת/ }),
    ).toHaveLength(4)
    expect(screen.getByRole('heading', { name: 'Big Buck Bunny', level: 2 })).toBeInTheDocument()
  })

  it('keeps the page RTL and uses YouTube thumbnails and the existing local play icon', () => {
    const { container } = render(<GuidesPage />)

    const page = screen.getByRole('region', {
      name: 'סרטוני הדרכה - מערכת הזמנות לאירועים',
    }).parentElement
    const images = [...container.querySelectorAll('img')]
    const thumbnails = images.filter((image) =>
      decodeURIComponent(image.getAttribute('src') ?? '').includes('https://i.ytimg.com/vi/'),
    )
    const playIcons = images.filter((image) => image.getAttribute('src') === '/guides/play.svg')

    expect(page).toHaveAttribute('dir', 'rtl')
    expect(thumbnails).toHaveLength(4)
    expect(playIcons).toHaveLength(4)
  })

  it('uses a blue H1 underline and Assistant captions', () => {
    const { container } = render(<GuidesPage />)

    const underline = container.querySelector('span.w-\\[30px\\]')
    expect(underline?.className).toContain('bg-primary')
    expect(underline?.className).not.toContain('bg-[#c70700]')

    const captions = screen.getAllByRole('heading', {
      level: 2,
    })
    expect(captions).toHaveLength(4)
    for (const caption of captions) {
      expect(caption.className).toContain('font-assistant')
    }
  })
})

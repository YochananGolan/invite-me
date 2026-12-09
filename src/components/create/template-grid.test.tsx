import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { TemplateGrid } from './template-grid'
import { he } from '@/i18n/he'

describe('TemplateGrid', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('selects a real designer template from the requested category', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co')
    const selected = vi.fn()
    render(<TemplateGrid eventType="בת מצווה" onTemplateSelect={selected} />)
    const first = screen.getByRole('button', {
      name: `${he.templateSelection.chooseTemplateAriaLabel} 1`,
    })
    await userEvent.click(first)
    expect(selected).toHaveBeenCalledWith('figma-final-1498-1388-v1')
    expect(first.querySelector('img')?.src).toContain(
      '/templates/final-2026-11/1498-1388/preview.png',
    )
  })
  it('renders one upload control and the final wedding preview', () => {
    render(<TemplateGrid eventType="חתונה" />)

    expect(
      screen.getByRole('button', { name: he.templateSelection.uploadTemplate }),
    ).toBeInTheDocument()
    expect(
      screen.getAllByRole('button', {
        name: new RegExp(`^${he.templateSelection.chooseTemplateAriaLabel}`),
      }),
    ).toHaveLength(1)
    const previews = screen.getAllByAltText(he.templateSelection.templatePreviewAlt)
    expect(previews).toHaveLength(1)
    expect(previews[0]).toHaveClass('group-hover:scale-[1.06]')
  })

  it('has no axe violations', async () => {
    const { container } = render(<TemplateGrid eventType="חתונה" />)

    expect(await axe(container)).toHaveNoViolations()
  })

  it('reports the selected template id', async () => {
    const user = userEvent.setup()
    const onTemplateSelect = vi.fn()
    render(<TemplateGrid eventType="חתונה" onTemplateSelect={onTemplateSelect} />)

    await user.click(
      screen.getByRole('button', {
        name: `${he.templateSelection.chooseTemplateAriaLabel} 1`,
      }),
    )

    expect(onTemplateSelect).toHaveBeenCalledWith('figma-final-1618-5452-v1')
  })
})

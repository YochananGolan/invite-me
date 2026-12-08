import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { ContactPage } from './contact-page'

describe('ContactPage', () => {
  it('renders the localized contact form', () => {
    render(<ContactPage />)

    expect(screen.getByRole('heading', { name: 'צרו קשר', level: 1 })).toBeInTheDocument()
    expect(screen.getByText('יש לכם בירור או שאלה')).toBeInTheDocument()
    expect(screen.getByLabelText('שם מלא')).toHaveAttribute('name', 'fullName')
    expect(screen.getByLabelText('אמייל')).toHaveAttribute('type', 'email')
    expect(screen.getByLabelText('תוכן הפניה')).toHaveAttribute('name', 'message')
    expect(screen.getByRole('button', { name: 'שליחה' })).toBeInTheDocument()
  })

  it('keeps the contact section RTL and the form controls keyboard-addressable', () => {
    render(<ContactPage />)

    const page = screen.getByRole('region', { name: 'צרו קשר' }).parentElement
    const form = screen.getByRole('form', { name: 'צרו קשר' })

    expect(page).toHaveAttribute('dir', 'rtl')
    expect(form.querySelectorAll('input, textarea')).toHaveLength(3)
  })

  // STRUCTURE assertions for the FEAT-002 Figma deltas (jsdom reads the class
  // list only; Playwright proves the rendered pill radius + Assistant intro).
  // Guards the blue H1 underline, Assistant intro font, 50px field-group gap,
  // and the rounded-[25px] primary submit button.
  it('applies the Figma delta classes to the underline, intro, gap and submit button', () => {
    const { container } = render(<ContactPage />)

    const underline = container.querySelector('span.w-\\[30px\\]')
    expect(underline?.className).toContain('bg-primary')
    expect(underline?.className).not.toContain('bg-[#c70700]')

    const intro = screen.getByText('יש לכם בירור או שאלה').closest('p')
    expect(intro?.className).toContain('font-assistant')

    const fieldGroup = screen.getByLabelText('שם מלא').closest('.contact-text-field')?.parentElement
    expect(fieldGroup?.className).toContain('gap-[50px]')

    const submit = screen.getByRole('button', { name: 'שליחה' })
    expect(submit.className).toContain('rounded-[25px]')
    expect(submit.className).toContain('bg-primary')
    expect(submit.className).toContain('text-base')
    expect(submit.className).toContain('md:text-lg')
  })
})

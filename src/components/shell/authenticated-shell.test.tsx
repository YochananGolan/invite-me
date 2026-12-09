import { render, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { he } from '@/i18n/he'
import { AuthenticatedShell } from './authenticated-shell'

vi.mock('next/navigation', () => ({ usePathname: () => '/dashboard' }))
vi.mock('./app-top-bar', async (importOriginal) => {
  const original = await importOriginal<typeof import('./app-top-bar')>()
  return { ...original, AppTopBar: original.AppTopBarView }
})
vi.mock('./app-sidebar', () => ({ AppSidebar: () => null }))
vi.mock('./app-mobile-top-bar', () => ({ AppMobileTopBar: () => null }))
vi.mock('./mobile-tab-bar', () => ({ MobileBottomNav: () => null }))
vi.mock('@/components/base/toaster', () => ({ Toaster: () => null }))

describe('dashboard initial chrome', () => {
  it('renders dashboard chrome on the server before page effects or data are available', () => {
    const html = renderToString(
      <AuthenticatedShell>
        <p>{he.dashboard.loading}</p>
      </AuthenticatedShell>,
    )
    expect(html).toContain(he.dashboard.title)
    expect(html).not.toContain(`>${he.appShell.defaultTitle}</h1>`)
    expect(html).toContain('h-[70px]')
    expect(html).not.toContain('h-[90px]')
  })

  it('retains the dashboard heading during the client loading state', () => {
    render(
      <AuthenticatedShell>
        <p>{he.dashboard.loading}</p>
      </AuthenticatedShell>,
    )
    expect(screen.getByRole('heading', { name: he.dashboard.title })).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: he.appShell.defaultTitle }),
    ).not.toBeInTheDocument()
  })
})

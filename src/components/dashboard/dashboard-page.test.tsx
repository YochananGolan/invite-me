import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DashboardContent } from './dashboard-page'
import { DashboardTables } from './dashboard-tables'
import { makeEvent } from '@/test/fixtures/dashboard'
import type { GuestRow } from '@/services/guests/guest-row'
import { he } from '@/i18n/he'

vi.mock('@/services/auth/use-auth', () => ({ useAuth: () => ({ status: 'signedOut' }) }))
const mocks = vi.hoisted(() => ({ addGuest: vi.fn(), success: vi.fn(), error: vi.fn() }))
vi.mock('@/hooks/use-toast', () => ({
  useToast: () => ({ success: mocks.success, error: mocks.error }),
}))
vi.mock('@/services/guests/guest-creation-service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/guests/guest-creation-service')>()),
  addEventGuest: mocks.addGuest,
}))
beforeEach(() => vi.clearAllMocks())

const guest = (
  id: string,
  status: GuestRow['status'],
  adults: number,
  children: number,
): GuestRow =>
  ({
    id,
    event_id: 'test',
    first_name: id,
    last_name: '',
    phone: null,
    status,
    adults,
    children,
    table_number: '1',
  }) as GuestRow

describe('DashboardContent', () => {
  it('opens the shared drawer and saves a new guest to this event without navigation', async () => {
    const added = guest('new', 'pending', 0, 0)
    mocks.addGuest.mockResolvedValue({ ok: true, data: added })
    const user = userEvent.setup()
    render(
      <DashboardContent
        data={{ event: makeEvent('current-event', '2099-01-01'), guests: [], isMock: false }}
      />,
    )
    await user.click(screen.getByRole('button', { name: he.guestCreation.actions }))
    await user.click(screen.getByRole('menuitem', { name: he.guestCreation.manual }))
    const dialog = screen.getByRole('dialog', { name: he.guestCreation.manualTitle })
    await user.type(within(dialog).getByLabelText(he.guestCreation.name), 'Test Guest')
    await user.type(within(dialog).getByLabelText(he.guestCreation.phone), '0501234567')
    expect(screen.queryByLabelText(he.guestCreation.manualTable)).not.toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: he.guestCreation.add }))
    expect(mocks.addGuest).toHaveBeenCalledExactlyOnceWith('current-event', {
      fullName: 'Test Guest',
      phone: '0501234567',
      tableNumber: '',
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('img', { name: `${he.dashboard.rsvpSummary}: 1` })).toBeInTheDocument()
  })
  it.each([
    [he.guestCreation.excel, he.guestCreation.excelTitle],
    [he.guestCreation.whatsapp, he.guestCreation.whatsappTitle],
  ])('opens the existing %s panel', async (method, title) => {
    const user = userEvent.setup()
    render(
      <DashboardContent
        data={{ event: makeEvent('current-event', '2099-01-01'), guests: [], isMock: false }}
      />,
    )
    await user.click(screen.getByRole('button', { name: he.guestCreation.actions }))
    await user.click(screen.getByRole('menuitem', { name: method }))
    expect(screen.getByRole('dialog', { name: title })).toBeInTheDocument()
    expect(mocks.addGuest).not.toHaveBeenCalled()
  })
  it('renders live legacy statistics instead of design sample numbers, deduplicating the same invitee', () => {
    render(
      <DashboardContent
        data={{
          event: makeEvent('test', '2099-01-01', {
            event_details: {
              date: '2099-01-01',
              hallName: 'Test Hall',
              hallAddress: 'Test Street',
            },
          }),
          isMock: false,
          guests: [
            guest('one', 'approved', 2, 1),
            guest('one', 'pending', 0, 0),
            guest('two', 'rejected', 0, 0),
            guest('three', 'pending', 0, 0),
          ],
        }}
      />,
    )
    expect(screen.getByText(/Test Hall/)).toBeInTheDocument()
    expect(
      screen.getByRole('img', { name: `${he.dashboard.invitedSummary}: 3` }),
    ).toBeInTheDocument()
    expect(screen.getByRole('img', { name: `${he.dashboard.rsvpSummary}: 3` })).toBeInTheDocument()
    const tables = screen.getByRole('list', { name: he.dashboard.tables })
    expect(within(tables).getByLabelText(he.dashboard.adults)).toHaveTextContent('2')
    expect(within(tables).getByLabelText(he.dashboard.children)).toHaveTextContent('1')
  })
  it('filters free tables using actual seating, without inventing occupancy', async () => {
    render(
      <DashboardTables
        tables={[{ table_number: '1', adults: 2, children: 1, total: 3 }]}
        tableCount={3}
      />,
    )
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
    await userEvent.click(screen.getByRole('checkbox', { name: he.dashboard.freeTables }))
    expect(screen.queryAllByRole('listitem')).toHaveLength(0)
    expect(screen.getByRole('status')).toHaveTextContent(he.dashboard.noFreeTables)
  })
})

describe('Dashboard empty state', () => {
  it('shows only the no-active-event state, without creation actions or a saved-events list', () => {
    render(<DashboardContent data={{ event: null, guests: [], isMock: false }} />)
    expect(screen.getByText(he.dashboard.noEvent)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: he.dashboard.create })).not.toBeInTheDocument()
    expect(screen.queryByText(he.guestCreation.savedEventsTitle)).not.toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })
})

describe('configured dashboard tables', () => {
  it('never invents empty tables from a legacy count', () => {
    const { rerender } = render(<DashboardTables tables={[]} tableCount={11} />)
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
    rerender(<DashboardTables tables={[]} tableCount={9} />)
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
    expect(screen.queryByText('10')).not.toBeInTheDocument()
    expect(screen.queryByText('11')).not.toBeInTheDocument()
  })
})

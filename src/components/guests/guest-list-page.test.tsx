import { useState, type ReactNode } from 'react'
import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ShellPageContext, type ShellPageInfo } from '@/components/shell/shell-page-context'
import { AppTopBarView } from '@/components/shell/app-top-bar'
import { AppMobileTopBar } from '@/components/shell/app-mobile-top-bar'
import { makeEvent } from '@/test/fixtures/dashboard'
import type { GuestFilter } from '@/domain/guest-list'
import { makeGuest } from '@/test/fixtures/guest-list'
import { he } from '@/i18n/he'
import { GuestListContent, GuestListPage } from './guest-list-page'

const mocks = vi.hoisted(() => ({
  remove: vi.fn(),
  add: vi.fn(),
  update: vi.fn(),
  load: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  push: vi.fn(),
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push }) }))
vi.mock('@/services/auth/use-auth', () => ({
  useAuth: () => ({ status: 'signedIn', user: { id: 'test-owner' } }),
}))
vi.mock('@/components/shell/use-logout', () => ({ useLogout: () => vi.fn() }))
vi.mock('@/hooks/use-toast', () => ({
  useToast: () => ({ success: mocks.success, error: mocks.error }),
}))
vi.mock('@/services/guests/guest-list-service', () => ({ loadGuestList: mocks.load }))
vi.mock('@/services/guests/guest-creation-service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/guests/guest-creation-service')>()),
  removeEventGuest: mocks.remove,
  addEventGuest: mocks.add,
  updateEventGuest: mocks.update,
}))
beforeEach(() => vi.resetAllMocks())

function ShellHarness({ children }: { children: ReactNode }): React.JSX.Element {
  const [info, setInfo] = useState<ShellPageInfo | null>(null)
  return (
    <ShellPageContext.Provider value={setInfo}>
      <AppTopBarView
        title={info?.title ?? ''}
        titleControl={info?.titleControl}
        onAddGuest={info?.onAddGuest}
        isDashboard
      />
      <AppMobileTopBar
        title={info?.title}
        titleControl={info?.mobileTitleControl}
        headerControl={info?.mobileHeaderControl}
      />
      {children}
    </ShellPageContext.Provider>
  )
}
function renderGuests(): ReturnType<typeof render> {
  return render(
    <ShellHarness>
      <GuestListContent
        data={{
          event: makeEvent('event-test', '2099-01-01'),
          isMock: false,
          guests: [
            makeGuest('One', {
              first_name: 'דנה',
              last_name: 'One',
              table_number: '10',
              allergy_note: 'Test allergy note',
              adults: 2,
              children: 1,
            }),
            makeGuest('Two', {
              first_name: 'Test',
              last_name: 'Two',
              table_number: '2',
              phone: '0500000002',
            }),
          ],
        }}
      />
    </ShellHarness>,
  )
}

describe('GuestListContent', () => {
  it('edits an existing guest without appending another row', async () => {
    const user = userEvent.setup()
    mocks.update.mockResolvedValue({
      ok: true,
      data: makeGuest('Two', { first_name: 'Updated', phone: '0500000002' }),
    })
    renderGuests()
    await user.click(
      screen.getAllByRole('button', {
        name: `${he.guestCreation.edit}: Test Two`,
      })[0] as HTMLElement,
    )
    const name = screen.getByRole('textbox', { name: he.guestCreation.name })
    await user.clear(name)
    await user.type(name, 'Updated Two')
    await user.click(screen.getByRole('button', { name: he.guestCreation.save }))
    await waitFor(() =>
      expect(mocks.update).toHaveBeenCalledWith(
        'event-test',
        'Two',
        expect.objectContaining({ fullName: 'Updated Two' }),
      ),
    )
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(3)
    expect(mocks.add).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
  it('returns to the report cards when navigation removes the selected filter', () => {
    const data = {
      event: makeEvent('event-test', '2099-01-01'),
      isMock: false,
      guests: [makeGuest('one')],
    }
    const view = render(<GuestListContent data={data} initialFilter="all" />)
    expect(screen.getByRole('table')).toBeInTheDocument()
    view.rerender(<GuestListContent data={data} initialFilter={null} />)
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: he.guestList.reports.pending })).toBeInTheDocument()
  })
  it('opens the selected report from the overview and exposes the filter dropdown', async () => {
    const user = userEvent.setup()
    render(
      <ShellHarness>
        <GuestListContent
          initialFilter={null}
          data={{
            event: makeEvent('event-test', '2099-01-01'),
            isMock: false,
            guests: [makeGuest('pending'), makeGuest('approved', { status: 'approved' })],
          }}
        />
      </ShellHarness>,
    )
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: he.guestList.reports.approved }))
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(2)
    expect(within(screen.getByRole('table')).getByText('Test approved')).toBeInTheDocument()
    expect(screen.getAllByRole('combobox', { name: he.guestList.filter })).toHaveLength(2)
  })
  it('renders table and mobile cards from real values in numeric table order', () => {
    renderGuests()
    const rows = within(screen.getByRole('table')).getAllByRole('row')
    expect(rows[1]).toHaveTextContent('Test Two')
    expect(rows[2]).toHaveTextContent('דנה One')
    expect(
      within(rows[2] as HTMLElement)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toContain('3')
    expect(
      within(screen.getByRole('list', { name: he.pages.guests })).getAllByRole('listitem'),
    ).toHaveLength(2)
    expect(screen.getAllByText('0500000002')[0]).toHaveAttribute('dir', 'ltr')
  })
  it('opens search, filters Hebrew/Latin text and phones, then clears it with Escape', async () => {
    const user = userEvent.setup()
    renderGuests()
    await user.click(screen.getByRole('button', { name: he.guestList.search }))
    const input = screen.getByRole('textbox', { name: he.guestList.search })
    expect(input).toHaveFocus()
    await user.click(input)
    await user.paste('דנה One')
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(2)
    await user.clear(input)
    await user.paste('050 000 0002')
    expect(within(screen.getByRole('table')).getAllByRole('row')[1]).toHaveTextContent('Test Two')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: he.guestList.search })).toHaveFocus()
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(3)
  })
  it('retains the guest on deletion failure and removes it from both layouts after successful retry', async () => {
    const user = userEvent.setup()
    mocks.remove
      .mockResolvedValueOnce({ ok: false, error: { kind: 'auth', message: 'Denied' } })
      .mockResolvedValueOnce({ ok: true, data: null })
    renderGuests()
    const name = `${he.guestCreation.remove}: Test Two`
    await user.click(screen.getAllByRole('button', { name })[0] as HTMLElement)
    expect(mocks.remove).not.toHaveBeenCalled()
    const dialog = screen.getByRole('alertdialog', { name: he.guestDeletion.title })
    expect(within(dialog).getByText('Test Two')).toBeVisible()
    await user.click(within(dialog).getByRole('button', { name: he.guestDeletion.confirm }))
    await waitFor(() => expect(mocks.error).toHaveBeenCalledWith(he.guestCreation.removeError))
    expect(screen.getAllByRole('button', { name, hidden: true })).toHaveLength(2)
    await user.click(within(dialog).getByRole('button', { name: he.guestDeletion.confirm }))
    await waitFor(() => expect(screen.queryAllByRole('button', { name })).toHaveLength(0))
    expect(mocks.remove).toHaveBeenNthCalledWith(2, 'Two')
    expect(mocks.success).toHaveBeenCalledWith(he.guestCreation.removeSuccess)
  })
  it('disables both delete controls while one request is pending', async () => {
    let finish: (value: unknown) => void = () => {}
    mocks.remove.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve
      }),
    )
    const user = userEvent.setup()
    renderGuests()
    const name = `${he.guestCreation.remove}: Test Two`
    await user.click(screen.getAllByRole('button', { name })[0] as HTMLElement)
    await user.click(screen.getByRole('button', { name: he.guestDeletion.confirm }))
    for (const button of screen.getAllByRole('button', { name, hidden: true }))
      expect(button).toBeDisabled()
    expect(screen.getByRole('button', { name: he.guestDeletion.cancel })).toBeDisabled()
    await user.keyboard('{Escape}')
    expect(screen.getByRole('alertdialog', { name: he.guestDeletion.title })).toBeVisible()
    finish({ ok: true, data: null })
    await waitFor(() => expect(screen.queryAllByRole('button', { name })).toHaveLength(0))
    expect(mocks.remove).toHaveBeenCalledTimes(1)
  })
  it('cancels guest deletion without a request and restores keyboard focus', async () => {
    const user = userEvent.setup()
    renderGuests()
    const trigger = screen.getAllByRole('button', {
      name: `${he.guestCreation.remove}: Test Two`,
    })[1] as HTMLElement
    await user.click(trigger)
    const cancel = screen.getByRole('button', { name: he.guestDeletion.cancel })
    expect(cancel).toHaveFocus()
    await user.click(cancel)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(mocks.remove).not.toHaveBeenCalled()
    expect(trigger).toHaveFocus()
  })
  it.each([he.appShell.inviteGuests, he.guestCreation.actions])(
    'uses the existing add menu from %s and updates the list',
    async (launcher) => {
      mocks.add.mockResolvedValue({
        ok: true,
        data: makeGuest('Added', { first_name: 'New', last_name: 'Guest' }),
      })
      const user = userEvent.setup()
      renderGuests()
      await user.click(screen.getByRole('button', { name: launcher }))
      await user.click(screen.getByRole('menuitem', { name: he.guestCreation.manual }))
      const drawer = screen.getByRole('dialog', { name: he.guestCreation.manualTitle })
      await user.type(within(drawer).getByLabelText(he.guestCreation.name), 'New Guest')
      await user.type(within(drawer).getByLabelText(he.guestCreation.phone), '0500000003')
      expect(screen.queryByLabelText(he.guestCreation.manualTable)).not.toBeInTheDocument()
      await user.click(within(drawer).getByRole('button', { name: he.guestCreation.add }))
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(mocks.add).toHaveBeenCalledWith('event-test', {
        fullName: 'New Guest',
        phone: '0500000003',
        tableNumber: '',
      })
      expect(within(screen.getByRole('table')).getByText('New Guest')).toBeInTheDocument()
    },
  )
  it.each([
    [he.guestCreation.excel, he.guestCreation.excelTitle],
    [he.guestCreation.whatsapp, he.guestCreation.whatsappTitle],
  ])('opens the existing %s panel', async (method, title) => {
    const user = userEvent.setup()
    renderGuests()
    await user.click(screen.getByRole('button', { name: he.appShell.inviteGuests }))
    await user.click(screen.getByRole('menuitem', { name: method }))
    expect(screen.getByRole('dialog', { name: title })).toBeInTheDocument()
  })
  it('opens the stored allergy note and disables note buttons for guests without notes', async () => {
    const user = userEvent.setup()
    renderGuests()
    expect(
      screen.getAllByRole('button', { name: `${he.guestList.notes}: Test Two` })[0],
    ).toBeDisabled()
    await user.click(
      screen.getAllByRole('button', { name: `${he.guestList.notes}: דנה One` })[0] as HTMLElement,
    )
    expect(screen.getByRole('dialog')).toHaveTextContent('Test allergy note')
  })
  it('shows an empty state and keeps adding available for an empty event', () => {
    render(
      <ShellHarness>
        <GuestListContent
          data={{ event: makeEvent('event-test', '2099-01-01'), guests: [], isMock: false }}
        />
      </ShellHarness>,
    )
    expect(screen.getByRole('status')).toHaveTextContent(he.guestCreation.empty)
    expect(screen.getByRole('button', { name: he.guestCreation.actions })).toBeInTheDocument()
  })
})

describe('GuestListPage', () => {
  it('shows loading, retries a load failure and forwards the explicit event ID', async () => {
    mocks.load
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ ok: true, data: { event: null, guests: [], isMock: false } })
    render(<GuestListPage requestedEventId="requested" />)
    expect(screen.getByRole('status')).toHaveAttribute('aria-label', he.guestCreation.loading)
    expect(await screen.findByRole('alert')).toHaveTextContent(he.guestCreation.loadError)
    await userEvent.click(screen.getByRole('button', { name: he.guestCreation.retry }))
    expect(await screen.findByText(he.dashboard.noEvent)).toBeInTheDocument()
    expect(mocks.load).toHaveBeenLastCalledWith('test-owner', 'requested')
  })
})

describe('guest selection in every report category', () => {
  it.each([
    'all',
    'approved',
    'pending',
    'rejected',
    'vegetarian',
    'glatt',
    'celiac',
    'allergy',
  ] as GuestFilter[])('allows selecting recipients in %s', async (filter) => {
    const selected = makeGuest('selection', {
      status: filter === 'rejected' ? 'rejected' : filter === 'pending' ? 'pending' : 'approved',
      veg_adults: 1,
      glatt_adults: 1,
      celiac_adults: 1,
      allergy_note: 'Test allergy',
    })
    render(
      <ShellHarness>
        <GuestListContent
          initialFilter={filter}
          data={{ event: makeEvent('event-test', '2099-01-01'), guests: [selected], isMock: false }}
        />
      </ShellHarness>,
    )
    const table = screen.getByRole('table')
    const checkboxes = within(table).getAllByRole('checkbox')
    expect(checkboxes).toHaveLength(2)
    await userEvent.click(checkboxes[1] as HTMLElement)
    expect(checkboxes[1]).toBeChecked()
    expect(screen.getByRole('button', { name: he.guestResend.send })).toBeEnabled()
  })
})

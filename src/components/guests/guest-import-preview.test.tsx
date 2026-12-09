import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { he } from '@/i18n/he'
import { GuestAddDrawer } from './guest-add-drawer'
import { useGuestAddition } from './use-guest-addition'

const mocks = vi.hoisted(() => ({
  parse: vi.fn(),
  preview: vi.fn(),
  save: vi.fn(),
  added: vi.fn(),
}))
vi.mock('@/services/guests/guest-creation-service', async (original) => ({
  ...(await original<typeof import('@/services/guests/guest-creation-service')>()),
  parseGuestImport: mocks.parse,
}))
vi.mock('@/services/guests/guest-import-service', () => ({
  previewGuestImport: mocks.preview,
  saveGuestImport: mocks.save,
}))
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }))
const rows = [
  { rowNumber: 2, fullName: 'Test אורח', phone: '0500000001', tableNumber: '2', status: 'ready' },
  { rowNumber: 4, fullName: 'Second', phone: '123', tableNumber: '3', status: 'invalid' },
]
function Harness() {
  const controller = useGuestAddition('event-test', mocks.added)
  return (
    <>
      <button onClick={() => controller.setMethod('excel')}>{he.guestCreation.excel}</button>
      <GuestAddDrawer controller={controller} />
    </>
  )
}
beforeEach(() => {
  vi.resetAllMocks()
  mocks.parse.mockResolvedValue(rows)
  mocks.preview.mockResolvedValue({ ok: true, data: rows })
})

describe('immediate guest import', () => {
  it('saves valid rows on upload and closes without confirmation', async () => {
    const user = userEvent.setup()
    mocks.save.mockResolvedValue({
      ok: true,
      data: {
        rows: [{ ...rows[0], status: 'saved' }, rows[1]],
        guests: [{ id: 'new-test' }],
      },
    })
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: he.guestCreation.excel }))
    await user.upload(
      screen.getByLabelText(he.guestCreation.upload),
      new File(['test'], 'test.csv', { type: 'text/csv' }),
    )
    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith('event-test', rows))
    expect(
      screen.queryByRole('region', { name: he.guestCreation.importPreview }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: he.guestCreation.importSave }),
    ).not.toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(mocks.added).toHaveBeenCalledWith([{ id: 'new-test' }])
  })
  it('blocks retry after an unknown write result', async () => {
    const user = userEvent.setup()
    mocks.save.mockResolvedValue({
      ok: true,
      data: { rows: [{ ...rows[0], status: 'unknown' }], guests: [] },
    })
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: he.guestCreation.excel }))
    await user.upload(
      screen.getByLabelText(he.guestCreation.upload),
      new File(['test'], 'test.xlsx'),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: he.guestCreation.excel }))
    expect(screen.getByLabelText(he.guestCreation.upload)).toBeDisabled()
    expect(screen.getByRole('alert')).toHaveTextContent(he.guestCreation.importUnknown)
    expect(mocks.save).toHaveBeenCalledTimes(1)
  })
})

import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { EditorImagePanel } from './editor-image-panel'
import { he } from '@/i18n/he'
import type { InvitationMedia } from '@/domain/invitation-media'

const media = vi.hoisted(() => ({
  read: vi.fn(),
  resolve: vi.fn(),
  remove: vi.fn(),
  upload: vi.fn(),
}))
vi.mock('@/services/invitation-document/invitation-media-service', () => ({
  readMediaLibrary: media.read,
  resolveMediaSource: media.resolve,
  removeLibraryImage: media.remove,
  importInvitationImage: media.upload,
}))
const copy = he.invitationMedia
const asset = (id: string): InvitationMedia => ({
  id,
  kind: 'image',
  mime: 'image/png',
  width: 100,
  height: 100,
})

beforeEach(() => {
  vi.resetAllMocks()
  media.read.mockReturnValue([])
  media.resolve.mockResolvedValue('data:image/png;base64,iVBORw0KGgo=')
})

describe('EditorImagePanel', () => {
  it('shows the design upload action without empty-state copy or a visible count', async () => {
    await act(async () => {
      render(
        <EditorImagePanel onAddImage={vi.fn()} onRemoveImage={vi.fn()} onBusyChange={vi.fn()} />,
      )
    })
    expect(screen.getByRole('button', { name: copy.upload })).toBeEnabled()
    expect(screen.queryByText(copy.empty)).not.toBeInTheDocument()
    expect(screen.queryByText(/\d+\s*\/\s*10/)).not.toBeInTheDocument()
  })

  it('disables upload at ten images and enables it after an image is removed', async () => {
    const onRemove = vi.fn()
    media.read.mockReturnValue(Array.from({ length: 10 }, (_, index) => asset(`image-${index}`)))
    render(
      <EditorImagePanel onAddImage={vi.fn()} onRemoveImage={onRemove} onBusyChange={vi.fn()} />,
    )
    await waitFor(() => expect(screen.getByRole('button', { name: copy.upload })).toBeDisabled())
    expect(screen.getByLabelText(copy.upload, { selector: 'input' })).toBeDisabled()
    expect(screen.queryByText(/\d+\s*\/\s*10/)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: `${copy.remove} 1` }))
    expect(onRemove).toHaveBeenCalledWith('image-0')
    expect(media.remove).toHaveBeenCalledWith('image-0')
    expect(screen.getByRole('button', { name: copy.upload })).toBeEnabled()
  })
})

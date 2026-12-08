import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { makeEvent } from '@/test/fixtures/dashboard'
import { he } from '@/i18n/he'
import { SavedInvitationContent } from './saved-invitation-page'
import type { InvitationDocument } from '@/services/invitation-document/invitation-document-session'

const document: InvitationDocument = {
  schemaVersion: 1,
  templateId: 'template-1',
  objects: [],
  layerOrder: [],
  assets: [],
  page: {
    width: 1064,
    height: 1479,
    background: { type: 'image', value: '/editor/invitation-background.png' },
  },
  editor: { locale: 'he-IL' },
}
describe('SavedInvitationContent', () => {
  it('shows the backend image and an explicit editor entry for the same event', () => {
    render(
      <SavedInvitationContent
        invitation={{
          event: makeEvent('saved-event', '2099-01-01'),
          document,
          previewUrl: 'https://example.test/backend.jpeg',
        }}
      />,
    )
    expect(screen.getByRole('img')).toHaveAttribute('src', 'https://example.test/backend.jpeg')
    expect(screen.getByRole('link', { name: he.savedInvitation.edit })).toHaveAttribute(
      'href',
      '/invitation-design?eventId=saved-event',
    )
    expect(
      screen.queryByRole('button', { name: he.invitationEditor.tools.text }),
    ).not.toBeInTheDocument()
    fireEvent.error(screen.getByRole('img'))
    expect(screen.getByRole('status')).toHaveTextContent(he.savedInvitation.missingPreview)
  })
  it('does not replace a missing backend preview with a local template and disables unsupported editing', () => {
    render(
      <SavedInvitationContent
        invitation={{ event: makeEvent('legacy', '2099-01-01'), document: null, previewUrl: null }}
      />,
    )
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: he.savedInvitation.edit })).toBeDisabled()
  })
})

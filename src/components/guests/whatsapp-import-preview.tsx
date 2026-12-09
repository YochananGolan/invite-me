'use client'

import { Button } from '@/components/base/button'
import { he } from '@/i18n/he'
import { GuestAddDrawer } from './guest-add-drawer'
import { useGuestAddition } from './use-guest-addition'

/** Development QA surface: uses the real drawer, with a synthetic event and mocked HTTP in E2E. */
export function WhatsAppImportPreview(): React.JSX.Element {
  const addition = useGuestAddition('00000000-0000-4000-8000-000000000001', () => {})
  return (
    <>
      <Button variant="outline" onClick={() => addition.setMethod('whatsapp')}>
        {he.guestCreation.whatsappTitle}
      </Button>
      <GuestAddDrawer controller={addition} />
    </>
  )
}

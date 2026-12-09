import { Suspense } from 'react'
import { InvitationSendPage } from '@/components/create/invitation-send-page'

export default function SendPage(): React.JSX.Element {
  return (
    <Suspense fallback={null}>
      <InvitationSendPage />
    </Suspense>
  )
}

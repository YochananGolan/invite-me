import { Suspense } from 'react'
import { InvitationSuccessPage } from '@/components/create/invitation-success-page'

export default function SuccessPage(): React.JSX.Element {
  return (
    <Suspense fallback={null}>
      <InvitationSuccessPage />
    </Suspense>
  )
}

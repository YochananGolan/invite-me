import { GuestCreationPage } from '@/components/guests/guest-creation-page'
import { Suspense } from 'react'

export default function CreateGuestsPage(): React.JSX.Element {
  return (
    <Suspense fallback={null}>
      <GuestCreationPage />
    </Suspense>
  )
}

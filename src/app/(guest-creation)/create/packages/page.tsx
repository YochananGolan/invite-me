import { Suspense } from 'react'
import { PackageSelectionPage } from '@/components/create/package-selection-page'

export default function PackagesPage(): React.JSX.Element {
  return (
    <Suspense fallback={null}>
      <PackageSelectionPage />
    </Suspense>
  )
}

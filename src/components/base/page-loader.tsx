import { Spinner } from './spinner'
import { he } from '@/i18n/he'

export function PageLoader(): React.JSX.Element {
  return (
    <div className="flex min-h-[45vh] w-full items-center justify-center py-16">
      <Spinner
        label={he.guestCreation.loading}
        className="size-16 border-[5px] text-danger motion-reduce:animate-none"
      />
    </div>
  )
}

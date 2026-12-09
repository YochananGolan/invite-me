import { StubPageTitle } from '@/components/shell/stub-page-title'
import { he } from '@/i18n/he'

/**
 * Protected "more" page. Chrome (app nav + <main>) comes from the (protected)
 * AppShell wrapper after the guard passes; this renders only the centered,
 * localized title placeholder until the real screen lands.
 */
export default function MorePage() {
  return <StubPageTitle title={he.pages.more} />
}

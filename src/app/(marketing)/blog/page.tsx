import { PublicPageShell } from '@/components/shell/public-page-shell'
import { StubPageTitle } from '@/components/shell/stub-page-title'
import { he } from '@/i18n/he'

/**
 * Public blog page (owner-approved SEO route). Placeholder: the shared public
 * nav surface + a single centered localized title until the real screen lands.
 */
export default function BlogPage() {
  return (
    <PublicPageShell>
      <StubPageTitle title={he.pages.blog} />
    </PublicPageShell>
  )
}

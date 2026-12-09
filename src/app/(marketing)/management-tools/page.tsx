import { ManagementToolsPage as ManagementToolsContent } from '@/components/marketing/management-tools-page'
import { PublicPageShell } from '@/components/shell/public-page-shell'

export default function ManagementToolsPage() {
  return (
    <PublicPageShell>
      <ManagementToolsContent />
    </PublicPageShell>
  )
}

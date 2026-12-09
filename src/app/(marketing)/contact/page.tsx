import { ContactPage as ContactContent } from '@/components/marketing/contact-page'
import { PublicPageShell } from '@/components/shell/public-page-shell'

export default function ContactPage() {
  return (
    <PublicPageShell>
      <ContactContent />
    </PublicPageShell>
  )
}

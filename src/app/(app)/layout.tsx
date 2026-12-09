import { AppShell } from '@/components/shell/app-shell'

/**
 * Layout for the dev catalogue routes (style-guide). It is NOT a product
 * screen, so it renders the shared shell in the PUBLIC variant — the public
 * desktop top-nav + public mobile bottom-nav — rather than the app nav.
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AppShell variant="public">{children}</AppShell>
}

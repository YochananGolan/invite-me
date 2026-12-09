import { CabinetHelpPage } from '@/components/support/cabinet-support-pages'

/**
 * Protected help page (עזרה). A sidebar destination (Figma 894-19496). Chrome
 * comes from the (protected) AuthenticatedShell after the guard passes; this
 * renders only the centered localized title until the real screen lands.
 */
export default function HelpPage() {
  return <CabinetHelpPage />
}

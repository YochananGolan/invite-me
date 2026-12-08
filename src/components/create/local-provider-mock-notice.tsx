'use client'

import { useProviderTestModes } from '@/components/development/provider-test-mode-context'
import { he } from '@/i18n/he'

export function LocalProviderMockNotice({
  hasPaymentChoice = false,
}: { hasPaymentChoice?: boolean } = {}): React.JSX.Element | null {
  const modes = useProviderTestModes()
  if (!Object.values(modes).some(Boolean)) return null
  const t = he.invitationSending
  const label = (value: boolean): string => (value ? t.providerSimulated : t.providerReal)
  return (
    <p
      role="note"
      className="pointer-events-none fixed bottom-2 left-2 z-50 max-w-[calc(100vw-16px)] rounded border border-primary/30 bg-white/95 px-3 py-2 text-[12px] text-primary shadow-sm"
    >
      {t.providerModesNotice
        .replace(
          '{payment}',
          hasPaymentChoice && modes.payment ? t.providerPaymentChoice : label(modes.payment),
        )
        .replace('{sms}', label(modes.sms))
        .replace('{whatsapp}', label(modes.whatsapp))}
    </p>
  )
}

'use client'

import Image from 'next/image'
import { Button } from '@/components/base/button'
import { Dialog } from '@/components/base/dialog'
import { he } from '@/i18n/he'
import { normalizeGuestPhone } from '@/domain/guest-identity'
import { useWhatsAppImport } from './use-whatsapp-import'
import { WhatsAppPhoneVerification } from './whatsapp-phone-verification'

const t = he.whatsappImport
export function WhatsAppImportPanel({
  eventId,
  onClose,
  onRefresh,
}: {
  eventId: string | null
  onClose: () => void
  onRefresh?: () => Promise<boolean>
}): React.JSX.Element {
  const { status, isBusy, message, run } = useWhatsAppImport(eventId, onRefresh)
  const phone = status?.connectUrl
    ? normalizeGuestPhone(new URL(status.connectUrl).pathname.slice(1))
    : null
  return (
    <div className="flex min-h-full flex-col items-center justify-between gap-8 pt-[clamp(32px,22vh,170px)] text-center text-base text-primary">
      <div className="flex w-full flex-col items-center">
        {status?.requiresPhone ? (
          <Dialog
            open
            title={t.verifyPhoneTitle}
            description={t.verifyPhoneHint}
            closeLabel={he.guestCreation.close}
            onOpenChange={(open) => {
              if (!open) onClose()
            }}
            className="max-w-[420px]"
          >
            <WhatsAppPhoneVerification onVerified={() => run('connect')} />
          </Dialog>
        ) : (
          <>
            <Image
              src="/guests/whatsapp.svg"
              alt=""
              width={132}
              height={137}
              className="h-[137px] w-[132px]"
            />
            <p className="mt-[35px] text-black">
              {t.phoneLabel}
              <span dir="ltr" className="block min-h-6">
                {phone ?? '\u00a0'}
              </span>
            </p>
            <div className="mt-[27px]">
              {status?.connectUrl ? (
                <a
                  href={status.connectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cursor-pointer underline underline-offset-2 focus-visible:outline-primary"
                >
                  {t.open}
                </a>
              ) : (
                <button
                  type="button"
                  disabled={isBusy || !eventId || !message}
                  onClick={() => void run('connect')}
                  className="cursor-pointer underline underline-offset-2 disabled:cursor-wait disabled:no-underline"
                  aria-busy={isBusy}
                >
                  {message ? t.retry : t.loading}
                </button>
              )}
            </div>
            {message && (
              <p role="status" className="text-sm text-neutral-600">
                {message}
              </p>
            )}
          </>
        )}
      </div>
      <Button variant="outline" className="h-10 w-full shrink-0 text-base" onClick={onClose}>
        {he.guestCreation.close}
      </Button>
    </div>
  )
}

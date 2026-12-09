'use client'

import Image from 'next/image'
import { useEffect, useState } from 'react'
import { TextField } from '@/components/base/text-field'
import { guestInputValidity } from '@/services/guests/guest-creation-service'
import { Button } from '@/components/base/button'
import { Drawer } from '@/components/base/drawer'
import { Spinner } from '@/components/base/spinner'
import { he } from '@/i18n/he'
import type { GuestAdditionController } from './use-guest-addition'
import { WhatsAppImportPanel } from './whatsapp-import-panel'
const t = he.guestCreation
export function GuestAddDrawer({
  controller,
}: {
  controller: GuestAdditionController
}): React.JSX.Element {
  const {
    method,
    setMethod,
    input,
    setInput,
    isSubmitting,
    message,
    fileInputRef,
    addManual,
    importExcel,
    downloadSample,
    editingGuestId,
  } = controller
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false)
  useEffect(() => setHasAttemptedSubmit(false), [method, editingGuestId])
  const validity = guestInputValidity(input)
  return (
    <Drawer
      open={method !== null}
      onOpenChange={(open) => {
        if (!open && !isSubmitting) setMethod(null)
      }}
      title={
        method === 'manual'
          ? editingGuestId
            ? t.editTitle
            : t.manualTitle
          : method === 'excel'
            ? t.excelTitle
            : t.whatsappTitle
      }
      closeLabel={t.close}
      className={
        method === 'whatsapp'
          ? 'w-80 max-w-[calc(100vw-40px)] md:w-[400px] md:max-w-[400px] [&>header]:p-[30px] md:[&>header]:p-5 [&>header>button]:hidden [&>div:last-child]:px-[30px] [&>div:last-child]:pb-[30px] [&>div:last-child]:pt-0 [&_h2]:text-base md:[&_h2]:text-2xl [&_h2]:font-medium [&_h2]:text-danger'
          : method === 'excel'
            ? 'w-[calc(100vw-40px)] max-w-[calc(100vw-40px)] border-l border-[#e0e0e0] md:w-[400px] md:max-w-[400px] [&>header]:absolute [&>header]:inset-x-0 [&>header]:top-0 [&>header]:p-[30px] [&>header>button]:hidden [&>div:last-child]:flex [&>div:last-child]:flex-col [&>div:last-child]:px-[30px] [&>div:last-child]:py-0 [&_h2]:text-base md:[&_h2]:text-2xl [&_h2]:font-medium [&_h2]:text-danger'
            : 'w-80 max-w-[calc(100vw-40px)] md:w-[400px] md:max-w-[400px] [&>header]:absolute [&>header]:inset-x-0 [&>header]:top-0 [&>header]:p-5 [&>header>button]:hidden [&>div:last-child]:flex [&>div:last-child]:flex-col [&>div:last-child]:px-5 [&>div:last-child]:py-20 md:[&>div:last-child]:px-[30px] [&_h2]:text-base md:[&_h2]:text-2xl [&_h2]:font-medium [&_h2]:text-danger'
      }
    >
      {method === 'manual' && (
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            setHasAttemptedSubmit(true)
            void addManual()
          }}
          className="my-auto flex w-full shrink-0 flex-col gap-[130px]"
        >
          <div className="flex flex-col gap-10">
            <TextField
              isRequired
              isDisabled={isSubmitting}
              ariaLabel={t.name}
              placeholder={t.name}
              className="min-h-[43px] justify-end [&>div]:pb-0"
              value={input.fullName}
              onValueChange={(fullName) => setInput({ ...input, fullName })}
              hasError={hasAttemptedSubmit && !validity.fullName}
              message={hasAttemptedSubmit && !validity.fullName ? t.nameValidation : ''}
            />
            <TextField
              isRequired
              isDisabled={isSubmitting}
              ariaLabel={t.phone}
              placeholder={t.phone}
              className="min-h-[43px] justify-end [&>div]:pb-0"
              type="tel"
              value={input.phone}
              onValueChange={(phone) => setInput({ ...input, phone })}
              hasError={hasAttemptedSubmit && !validity.phone}
              message={hasAttemptedSubmit && !validity.phone ? t.phoneValidation : ''}
            />
          </div>
          <div className="flex flex-row-reverse overflow-hidden rounded-full border border-primary text-base text-primary">
            <button
              type="submit"
              disabled={isSubmitting}
              aria-busy={isSubmitting}
              className="flex h-9 flex-1 cursor-pointer items-center justify-center gap-2 border-r border-primary disabled:cursor-wait"
            >
              {isSubmitting && <Spinner label={t.saving} className="size-4" />}
              {isSubmitting ? t.saving : editingGuestId ? t.save : t.add}
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => setMethod(null)}
              className="h-9 flex-1 cursor-pointer disabled:cursor-not-allowed"
            >
              {t.close}
            </button>
          </div>
        </form>
      )}
      {method === 'excel' && (
        <div className="my-auto flex w-full shrink-0 flex-col items-center gap-[130px] py-[100px] text-center text-primary">
          <div className="flex flex-col items-center gap-2.5">
            <Image
              src="/guests/excel.svg"
              alt=""
              width={149}
              height={180.042}
              className="h-[180.042px] w-[149px]"
            />
            <input
              ref={fileInputRef}
              type="file"
              aria-label={t.upload}
              disabled={isSubmitting || controller.isImportUncertain}
              accept=".xlsx,.xls,.csv"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) void importExcel(file)
              }}
            />
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => void downloadSample()}
              className="cursor-pointer text-base leading-normal underline disabled:cursor-not-allowed"
            >
              {t.sample}
            </button>
            <button
              type="button"
              disabled={isSubmitting || controller.isImportUncertain}
              aria-busy={isSubmitting}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex cursor-pointer items-center gap-2 text-base leading-normal underline disabled:cursor-wait"
            >
              {isSubmitting && <Spinner label={t.saving} className="size-4" />}
              {isSubmitting ? t.saving : t.upload}
            </button>
          </div>
          <Button
            variant="outline"
            className="h-10 w-full text-base"
            disabled={isSubmitting}
            onClick={() => setMethod(null)}
          >
            {t.close}
          </Button>
        </div>
      )}
      {method === 'whatsapp' && (
        <WhatsAppImportPanel
          eventId={controller.eventId}
          onRefresh={controller.reloadGuests}
          onClose={() => setMethod(null)}
        />
      )}
      {message &&
        !(
          method === 'manual' &&
          message === t.validation &&
          Object.values(validity).some((isValid) => !isValid)
        ) && (
          <p
            role={message === t.importSuccess ? 'status' : 'alert'}
            className={`mt-5 ${message === t.importSuccess ? 'text-success' : 'text-danger'}`}
          >
            {message}
          </p>
        )}
    </Drawer>
  )
}

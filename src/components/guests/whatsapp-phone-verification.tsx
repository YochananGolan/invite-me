'use client'

import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/base/button'
import { TextField } from '@/components/base/text-field'
import { OtpInput } from '@/components/auth/otp-input'
import { he } from '@/i18n/he'
import { requestImportPhoneOtp, confirmImportPhoneOtp } from '@/services/auth/auth-store'

const t = he.whatsappImport
export function WhatsAppPhoneVerification({
  onVerified,
}: {
  onVerified: () => Promise<void>
}): React.JSX.Element {
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [isSent, setIsSent] = useState(false)
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState('')
  const [cooldown, setCooldown] = useState(0)
  const pending = useRef(false)
  const isMounted = useRef(true)
  useEffect(() => {
    isMounted.current = true
    return () => {
      isMounted.current = false
    }
  }, [])
  useEffect(() => {
    if (!cooldown) return
    const timer = setTimeout(() => setCooldown((value) => Math.max(0, value - 1)), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])
  const submit = async (isResend = false): Promise<void> => {
    if (pending.current) return
    pending.current = true
    setIsBusy(true)
    setError('')
    try {
      const result =
        isSent && !isResend
          ? await confirmImportPhoneOtp(phone, code)
          : await requestImportPhoneOtp(phone)
      if (!isMounted.current) return
      if (!result.ok) {
        setError(result.message)
        return
      }
      if (isSent && !isResend) {
        await onVerified()
        return
      }
      setIsSent(true)
      setCode('')
      setCooldown(60)
    } catch {
      if (isMounted.current) setError(t.error)
    } finally {
      pending.current = false
      if (isMounted.current) setIsBusy(false)
    }
  }
  return (
    <form
      className="flex w-full flex-col gap-6 text-black"
      dir="rtl"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <p className="text-base">{t.verifyPhoneHint}</p>
      {isSent ? (
        <>
          <p>
            {t.codeSent} <bdi dir="ltr">{phone}</bdi>
          </p>
          <OtpInput
            value={code}
            onValueChange={setCode}
            hasError={Boolean(error)}
            isDisabled={isBusy}
          />
        </>
      ) : (
        <TextField
          label={t.phoneField}
          type="tel"
          value={phone}
          onValueChange={setPhone}
          maxLength={16}
          isDisabled={isBusy}
        />
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <Button
        type="submit"
        disabled={isBusy || (isSent ? code.length !== 6 : !phone)}
        aria-busy={isBusy}
      >
        {isSent ? t.confirmCode : t.sendCode}
      </Button>
      {isSent && (
        <div className="flex flex-wrap justify-between gap-3">
          <button
            type="button"
            disabled={isBusy || cooldown > 0}
            className="cursor-pointer text-primary underline disabled:cursor-not-allowed disabled:opacity-50"
            onClick={() => void submit(true)}
          >
            {t.resendCode}
            {cooldown > 0 ? ' (' + cooldown + ')' : ''}
          </button>
          <button
            type="button"
            disabled={isBusy}
            className="cursor-pointer text-primary underline disabled:cursor-not-allowed"
            onClick={() => {
              setIsSent(false)
              setCode('')
              setError('')
            }}
          >
            {t.changePhone}
          </button>
        </div>
      )}
    </form>
  )
}

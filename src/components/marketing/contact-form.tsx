'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import Image from 'next/image'
import { TextField } from '@/components/base/text-field'
import { he } from '@/i18n/he'
import { useToast } from '@/hooks/use-toast'
import { sendContactMessage } from '@/services/contact/contact-service'
import './contact-form.css'

export function ContactForm({
  variant = 'public',
}: {
  variant?: 'public' | 'cabinet'
}): React.JSX.Element {
  const isCabinet = variant === 'cabinet'
  const toast = useToast()
  const busy = useRef(false)
  const [isSending, setIsSending] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  useEffect(() => {
    if (!isSuccess) return
    const timer = window.setTimeout(() => setIsSuccess(false), 3000)
    return () => window.clearTimeout(timer)
  }, [isSuccess])
  const submit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault()
    if (busy.current) return
    const form = event.currentTarget
    const fields = new FormData(form)
    const message = {
      name: String(fields.get('fullName') ?? '').trim(),
      email: String(fields.get('email') ?? '').trim(),
      message: String(fields.get('message') ?? '').trim(),
    }
    if (!message.name || !message.email || !message.message) {
      toast.error(he.contactPage.required)
      return
    }
    busy.current = true
    setIsSending(true)
    try {
      const result = await sendContactMessage(message)
      if (!result.ok) {
        toast.error(he.contactPage.error)
        return
      }
      form.reset()
      setFullName('')
      setEmail('')
      setIsSuccess(true)
    } catch {
      toast.error(he.contactPage.error)
    } finally {
      busy.current = false
      setIsSending(false)
    }
  }
  if (isSuccess)
    return (
      <div
        role="status"
        className="flex min-h-[350px] flex-col items-center justify-center gap-8 py-10 text-center"
      >
        <Image src="/guests/success-check.svg" alt="" width={160} height={160} />
        <p className="text-xl font-medium text-success">{he.contactPage.sent}</p>
      </div>
    )
  return (
    <form
      onSubmit={(event) => void submit(event)}
      aria-label={isCabinet ? he.pages.help : he.contactPage.heading}
      className={`flex flex-col ${isCabinet ? 'contact-form-cabinet' : ''}`}
    >
      <p className="mb-[50px] text-right font-assistant text-base leading-[21px] text-black md:mb-[50px] md:text-[21px] md:leading-[27px]">
        {he.contactPage.intro.map((line) => (
          <span key={line} className="block">
            {line}
          </span>
        ))}
      </p>

      <div className="flex flex-col gap-[50px]">
        <TextField
          isRequired
          isDisabled={isSending}
          ariaLabel={he.contactPage.fullName}
          placeholder={he.contactPage.fullName}
          label={fullName ? he.contactPage.fullName : ''}
          name="fullName"
          value={fullName}
          onValueChange={setFullName}
          className="contact-text-field"
        />
        <TextField
          isRequired
          isDisabled={isSending}
          ariaLabel={he.contactPage.email}
          placeholder={he.contactPage.email}
          label={email ? he.contactPage.email : ''}
          name="email"
          type="email"
          value={email}
          onValueChange={setEmail}
          className="contact-text-field"
        />
        <label className="flex min-h-[86px] flex-col justify-between text-right text-base text-neutral-600">
          {he.contactPage.message}
          <textarea
            required
            disabled={isSending}
            aria-label={he.contactPage.message}
            name="message"
            className="min-h-[56px] resize-none border-0 border-b border-[#d3d3d3] bg-transparent px-0 text-right text-black outline-none focus:border-primary"
          />
        </label>
      </div>

      <button
        type="submit"
        disabled={isSending}
        aria-busy={isSending}
        className="mt-[50px] w-full cursor-pointer rounded-[25px] bg-primary px-2 py-2 text-base leading-[24px] font-bold md:leading-[18px] text-white transition-colors hover:bg-primary-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-wait disabled:opacity-60 md:mt-[50px] md:h-[42px] md:py-0 md:text-lg"
      >
        {isCabinet ? he.contactPage.confirm : he.contactPage.submit}
      </button>
    </form>
  )
}

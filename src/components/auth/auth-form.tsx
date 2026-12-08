'use client'

import * as React from 'react'

import { Button } from '@/components/base/button'
import { TextField } from '@/components/base/text-field'
import { he } from '@/i18n/he'
import { AuthStatus } from '@/services/auth/auth-state'
import { useAuth } from '@/services/auth/use-auth'

/**
 * Minimal client auth form driving the single auth store (M1-06).
 *
 * Reuses the existing base primitives (`TextField`, `Button`) and reads session
 * state ONLY via `useAuth()` — never Supabase or localStorage directly. All
 * strings come from `he.ts` (no raw text in JSX) and the form is RTL.
 *
 * Scope: this is the minimal form only — it drives sign-in / sign-up / reset
 * and shows the signed-in identity + logout. NO route guard and NO routing live
 * here (that is M1-08); the form is purely a consumer of the store.
 */
type FormView = 'signIn' | 'signUp' | 'reset'

const t = he.auth

export function AuthForm(): React.JSX.Element {
  const auth = useAuth()
  const [view, setView] = React.useState<FormView>('signIn')
  const [email, setEmail] = React.useState('')
  const [fullName, setFullName] = React.useState('')
  const [phone, setPhone] = React.useState('')
  const [notice, setNotice] = React.useState('')

  const isBusy = auth.status === AuthStatus.Authenticating
  const errorMessage = auth.status === AuthStatus.Error ? auth.error : null

  // While the store restores the persisted session, show a neutral loading
  // state so the UI never flashes a signed-out form over a valid session.
  if (auth.status === AuthStatus.Initialising) {
    return (
      <div dir="rtl" className="text-center text-neutral-600">
        {t.loading}
      </div>
    )
  }

  if (auth.status === AuthStatus.SignedIn && auth.user) {
    return (
      <div dir="rtl" className="flex flex-col gap-4">
        <p className="text-right text-neutral-900">
          {t.signedInAs}
          <span className="font-bold"> {auth.user.email ?? auth.user.id}</span>
        </p>
        <Button isBlock onClick={() => void auth.signOut()}>
          {t.signOut}
        </Button>
      </div>
    )
  }

  function switchView(next: FormView): void {
    setView(next)
    setNotice('')
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setNotice('')

    if (view === 'signIn') {
      const result = await auth.signInWithEmail(email)
      if (result.ok) {
        // A real magic-link email was sent (owner decision D1a).
        setNotice(t.screens.emailSentNotice)
      } else if (result.reason === 'not_registered') {
        // The store no longer sets an error state for an unregistered email
        // (the modal branches on this), so surface the legacy "not registered"
        // message locally here. Error-reason failures use the store error state.
        setNotice(t.screens.emailNotFound.body)
      }
      return
    }
    if (view === 'signUp') {
      const result = await auth.signUpWithEmail({ email, fullName, phone })
      if (result.ok) setNotice(t.checkEmailNotice)
      return
    }
    const resetResult = await auth.requestPasswordReset(email)
    // Reset intentionally shows the same notice whether or not the email exists,
    // so the form never reveals which addresses are registered.
    if (resetResult.ok) setNotice(t.resetSentNotice)
  }

  const title = view === 'signUp' ? t.signUpTitle : view === 'reset' ? t.resetTitle : t.signInTitle
  const submitLabel =
    view === 'signUp'
      ? isBusy
        ? t.signUpSubmitBusy
        : t.signUpSubmit
      : view === 'reset'
        ? isBusy
          ? t.resetSubmitBusy
          : t.resetSubmit
        : isBusy
          ? t.signInSubmitBusy
          : t.signInSubmit

  return (
    <form dir="rtl" onSubmit={(event) => void handleSubmit(event)} className="flex flex-col gap-5">
      <h2 className="text-right text-lg font-bold text-primary">{title}</h2>

      {view === 'signUp' ? (
        <TextField
          label={t.fullNameLabel}
          placeholder={t.fullNamePlaceholder}
          value={fullName}
          onValueChange={setFullName}
        />
      ) : null}

      <TextField
        type="email"
        label={t.emailLabel}
        placeholder={t.emailPlaceholder}
        value={email}
        onValueChange={setEmail}
        hasError={Boolean(errorMessage)}
        message={errorMessage ?? ''}
      />

      {view === 'signUp' ? (
        <TextField
          type="tel"
          label={t.phoneLabel}
          placeholder={t.phonePlaceholder}
          value={phone}
          onValueChange={setPhone}
        />
      ) : null}

      {notice ? (
        <p role="status" className="text-right text-sm text-neutral-600">
          {notice}
        </p>
      ) : null}

      <Button type="submit" isBlock isLoading={isBusy}>
        {submitLabel}
      </Button>

      <div className="flex flex-col gap-2 text-right text-sm">
        {view !== 'signUp' ? (
          <button
            type="button"
            className="cursor-pointer text-primary hover:underline"
            onClick={() => switchView('signUp')}
          >
            {t.toSignUp}
          </button>
        ) : null}
        {view !== 'signIn' ? (
          <button
            type="button"
            className="cursor-pointer text-primary hover:underline"
            onClick={() => switchView('signIn')}
          >
            {t.toSignIn}
          </button>
        ) : null}
        {view === 'signIn' ? (
          <button
            type="button"
            className="cursor-pointer text-primary hover:underline"
            onClick={() => switchView('reset')}
          >
            {t.toReset}
          </button>
        ) : null}
      </div>
    </form>
  )
}

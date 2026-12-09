'use client'

import * as React from 'react'
import { BrandLogo } from '@/components/base/brand-logo'

import { he } from '@/i18n/he'

/**
 * AuthDesktopChrome — the desktop stepper background the auth modal floats over
 * (context for the Figma desktop frames 817-110052 etc., where the modal sits
 * on a dimmed `אנא הוסיפו את האורחים` stepper page).
 *
 * Purely decorative framing for the preview route screenshots: a `#EEECEC`
 * header band with the Meet logo (⚠️ placeholder) + `התחברות` outline pill, the
 * 4-step progression (step 3 active red, steps 1-2 green check, step 4 gray),
 * and the red step title. It is NOT part of the auth deliverable itself — the
 * modal is — and carries no interactivity.
 *
 * Logo: the real Meet dashed-circle logo exported from Figma
 * (`public/auth/meet-logo.png`, node 817:110062).
 */

interface StepItem {
  index: number
  label: string
  state: 'done' | 'active' | 'todo'
}

const steps: StepItem[] = [
  { index: 1, label: he.stepper.labels[0], state: 'done' },
  { index: 2, label: he.stepper.labels[1], state: 'done' },
  { index: 3, label: he.stepper.labels[2], state: 'active' },
  { index: 4, label: he.stepper.labels[3], state: 'todo' },
]

function StepRow({ step }: { step: StepItem }): React.JSX.Element {
  const chipBase =
    'flex h-[30px] min-w-[30px] items-center justify-center rounded-[26px] px-[10px] py-[2px] text-lg'
  const chip =
    step.state === 'done'
      ? `${chipBase} bg-success text-white`
      : step.state === 'active'
        ? `${chipBase} bg-danger text-white`
        : `${chipBase} bg-neutral-200 text-neutral-900`
  return (
    <div className="flex items-center gap-3">
      <span className={chip}>
        {step.state === 'done' ? (
          <svg viewBox="0 0 24 24" fill="none" className="size-4" aria-hidden="true">
            <path
              d="M5 13l4 4L19 7"
              stroke="currentColor"
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ) : (
          step.index
        )}
      </span>
      <span className="text-lg text-neutral-900">{step.label}</span>
    </div>
  )
}

export function AuthDesktopChrome(): React.JSX.Element {
  return (
    <div dir="rtl" className="flex min-h-screen flex-col bg-white">
      <header className="flex h-[90px] items-center justify-between bg-neutral-200 px-8">
        {/* Real Meet logo exported from Figma (node 773:7109), text as outlines. */}
        <BrandLogo size={73} ariaLabel={he.footer.logoAlt} />
        <span className="rounded-[25px] border border-primary px-6 py-2 text-base text-primary">
          {he.header.login}
        </span>
      </header>

      <div className="mx-auto flex w-full max-w-5xl flex-col items-center gap-10 px-8 py-12">
        <nav
          aria-label={he.stepper.labels.join(' ')}
          className="flex items-center justify-center gap-8"
        >
          {steps.map((step) => (
            <StepRow key={step.index} step={step} />
          ))}
        </nav>
        <h1 className="text-[22px] font-medium text-danger">{he.auth.screens.mobile.stepTitle}</h1>
      </div>
    </div>
  )
}

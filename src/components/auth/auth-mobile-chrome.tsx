'use client'

import * as React from 'react'
import { BrandLogo } from '@/components/base/brand-logo'

import { he } from '@/i18n/he'
import {
  MobileTabBar,
  MOBILE_TAB_ICONS,
  MOBILE_TAB_LABELS,
  type MobileTabBarItem,
} from '@/components/shell/mobile-tab-bar'

/**
 * AuthMobileChrome — the mobile shell that frames the auth screens for the
 * 360×770 Figma frames (821-110612 / 821-111185 / 817-109336 / 821-111349).
 *
 * It renders ONLY the decorative frame behind/around the auth modal so the
 * mobile screenshots match Figma: a `#EEECEC` (neutral-200) header with an
 * avatar + Meet logo + tagline + red step title, a compact 4-step stepper, and
 * a fixed bottom tab bar (עמוד הבית / כלי ניהול / מחירים / הדרכה / צרו קשר).
 *
 * REUSE vs ADD decision:
 *   - Bottom tab bar: now the SHARED <MobileTabBar/> (shell/mobile-tab-bar.tsx),
 *     the same component the app shell renders. It is used here in static-span
 *     mode (non-navigating) with the Home item active and the auth-specific
 *     wrapper classes (z-10, no `md:hidden`), so the rendered frame is identical
 *     to the previously-inlined bar. Labels + icons come from the shared module.
 *   - Header: the auth mobile header (#EEECEC + avatar + centered logo + red
 *     step title) DIFFERS from the app-shell header (logo-right inline nav), so
 *     it is built here.
 *
 * Logo: the real Meet logo exported from Figma as SVG with text outlined
 * (`/auth/meet-logo.svg`, node 773:7109) — no font dependency.
 */

const t = he.auth.screens.mobile

interface StepItem {
  index: number
  label: string
  state: 'done' | 'active' | 'todo'
}

// Compact 4-step stepper state matching the "הוספת אורחים" (step 3) frame:
// steps 1-2 done (green check), step 3 active (red), step 4 to-do (gray).
const steps: StepItem[] = [
  { index: 1, label: he.stepper.labels[0], state: 'done' },
  { index: 2, label: he.stepper.labels[1], state: 'done' },
  { index: 3, label: he.stepper.labels[2], state: 'active' },
  { index: 4, label: he.stepper.labels[3], state: 'todo' },
]

// Bottom-bar items — shared labels/icons; Home is the active (current) item.
// Static (non-navigating) spans, matching the previous auth frame bar.
const tabBarItems: MobileTabBarItem[] = [
  { label: MOBILE_TAB_LABELS.home, Icon: MOBILE_TAB_ICONS.home, isActive: true },
  { label: MOBILE_TAB_LABELS.tools, Icon: MOBILE_TAB_ICONS.tools },
  { label: MOBILE_TAB_LABELS.pricing, Icon: MOBILE_TAB_ICONS.pricing },
  { label: MOBILE_TAB_LABELS.guide, Icon: MOBILE_TAB_ICONS.guide },
  { label: MOBILE_TAB_LABELS.contact, Icon: MOBILE_TAB_ICONS.contact },
]

function StepperChip({ step }: { step: StepItem }): React.JSX.Element {
  const base = 'flex h-[22px] w-[30px] items-center justify-center rounded-[26px] text-sm'
  if (step.state === 'done') {
    return (
      <span className={`${base} bg-success text-white`} aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" className="size-3.5">
          <path
            d="M5 13l4 4L19 7"
            stroke="currentColor"
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    )
  }
  if (step.state === 'active') {
    return <span className={`${base} bg-danger text-white`}>{step.index}</span>
  }
  return <span className={`${base} bg-neutral-200 text-neutral-900`}>{step.index}</span>
}

export function AuthMobileChrome(): React.JSX.Element {
  return (
    <div dir="rtl" className="flex min-h-screen flex-col bg-white pb-20">
      {/* Header: #EEECEC band with avatar (left), centered logo + tagline. */}
      <header className="relative flex items-center justify-between bg-neutral-200 px-4 pt-4 pb-3">
        <span
          className="flex size-10 items-center justify-center rounded-full bg-white text-neutral-600"
          aria-label={t.avatarAlt}
          role="img"
        >
          <svg viewBox="0 0 24 24" fill="none" className="size-6" aria-hidden="true">
            <circle cx={12} cy={8} r={4} stroke="currentColor" strokeWidth={2} />
            <path d="M4 20c0-4 4-6 8-6s8 2 8 6" stroke="currentColor" strokeWidth={2} />
          </svg>
        </span>

        <span className="absolute left-1/2 flex -translate-x-1/2 flex-col items-center">
          {/* Real Meet logo exported from Figma (node 773:7109), text as outlines. */}
          <BrandLogo size={40} ariaLabel={t.logoAlt} />
          <span className="mt-1 text-[10px] text-neutral-600">{t.tagline}</span>
        </span>

        <span className="size-10" aria-hidden="true" />
      </header>

      {/* Compact 4-step stepper. */}
      <nav
        aria-label={he.stepper.labels.join(' ')}
        className="flex items-center justify-center gap-2 px-4 py-3"
      >
        {steps.map((step, i) => (
          <React.Fragment key={step.index}>
            <StepperChip step={step} />
            {i < steps.length - 1 ? (
              <span className="h-px w-4 bg-neutral-300" aria-hidden="true" />
            ) : null}
          </React.Fragment>
        ))}
      </nav>

      {/* Red step title. */}
      <p className="px-4 pb-4 text-center text-lg font-medium text-danger">{t.stepTitle}</p>

      {/* Spacer — the auth modal/sheet renders over this frame. */}
      <div className="flex-1" />

      {/* Fixed bottom tab bar — shared <MobileTabBar/> in static-span mode,
          z-10 (no `md:hidden`), text-xs labels, Home active (text-danger +
          aria-current). Identical output to the previously-inlined bar. */}
      <MobileTabBar
        items={tabBarItems}
        mode="static"
        ariaLabel={he.header.navAriaLabel}
        className="fixed inset-x-0 bottom-0 z-10 flex items-stretch justify-around border-t border-neutral-300 bg-white"
        itemClassName="flex flex-1 flex-col items-center gap-1 py-2 text-xs"
        activeItemClassName="text-danger"
        inactiveItemClassName="text-neutral-600"
      />
    </div>
  )
}

import * as React from 'react'

/**
 * StubPageTitle — a minimal centered page title for the FEAT-002 placeholder
 * routes (public + protected). The real screens land in later milestones; these
 * stubs only prove the route exists behind the correct nav surface and renders
 * a single centered, localized title (RTL via the root <html dir="rtl">).
 *
 * It renders ONLY the title content — the surrounding chrome (nav + <main>
 * landmark) comes from the shared AppShell the host route wraps it in, so there
 * is no nested <main> here.
 */
export function StubPageTitle({ title }: { title: string }): React.JSX.Element {
  return (
    <section className="flex min-h-[50vh] items-center justify-center px-6 py-16 text-center">
      <h1 className="text-2xl font-bold text-neutral-900">{title}</h1>
    </section>
  )
}

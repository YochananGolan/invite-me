import { Toaster } from '@/components/base/toaster'

/**
 * Layout for marketing routes (the public landing page). Renders its own
 * content without the app shell chrome — the landing page provides its own
 * header/footer. A single <Toaster /> is mounted so toasts still work here.
 */
export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative isolate min-h-screen overflow-x-clip bg-white">
      <div
        aria-hidden="true"
        className="public-page-backdrop pointer-events-none absolute inset-x-0 top-0 h-[102px] md:h-[544px]"
      />
      <div className="relative z-10 flex min-h-screen flex-col">{children}</div>
      <Toaster />
    </div>
  )
}

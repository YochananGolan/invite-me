import type { Metadata } from 'next'
import localFont from 'next/font/local'
import './globals.css'
import { ProviderTestModeProvider } from '@/components/development/provider-test-mode-context'
import { providerTestModes } from '@/lib/development/provider-test-mode'

// Bundle the fonts locally so builds do not depend on Google Fonts responses.
// The variable files include the Hebrew/Latin glyphs and dashboard light weights.
const heebo = localFont({
  src: '../../public/fonts/invitations/heebo-Heebo[wght].ttf',
  weight: '100 900',
  display: 'swap',
  variable: '--font-heebo',
})

// Assistant backs the contact intro + guides captions (not covered by Heebo).
const assistant = localFont({
  src: '../../public/fonts/invitations/assistant-Assistant[wght].ttf',
  weight: '200 800',
  display: 'swap',
  variable: '--font-assistant',
})

// Kaushan Script backs the "meet" wordmark in the landing footer logo badge
// (Figma 754-10612 / 754-10623). Latin-only; the mark is the Latin word "meet".
const kaushanScript = localFont({
  src: '../../public/fonts/site/KaushanScript-Regular.ttf',
  weight: '400',
  display: 'swap',
  variable: '--font-kaushan',
})

export const metadata: Metadata = {
  title: 'Meet-M',
  icons: {
    icon: '/favicon.svg',
    shortcut: '/favicon.svg',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="he"
      dir="rtl"
      className={`${heebo.variable} ${assistant.variable} ${kaushanScript.variable}`}
    >
      {/* Browser extensions such as Grammarly inject body attributes before hydration. */}
      <body className={heebo.className} suppressHydrationWarning>
        <ProviderTestModeProvider modes={providerTestModes()}>{children}</ProviderTestModeProvider>
      </body>
    </html>
  )
}

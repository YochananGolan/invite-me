'use client'

import { createContext, useContext, type ReactNode } from 'react'
import type { ProviderTestModes } from '@/lib/development/provider-test-mode'

const ProviderTestModeContext = createContext<ProviderTestModes>({
  payment: false,
  sms: false,
  whatsapp: false,
})

export function ProviderTestModeProvider({
  modes,
  children,
}: {
  modes: ProviderTestModes
  children: ReactNode
}): React.JSX.Element {
  return (
    <ProviderTestModeContext.Provider value={modes}>{children}</ProviderTestModeContext.Provider>
  )
}

export function useProviderTestModes(): ProviderTestModes {
  return useContext(ProviderTestModeContext)
}

'use client'

import { createContext, useContext, useEffect } from 'react'
import type { AddGuestMethod } from '@/components/guests/use-guest-addition'

export interface ShellPageInfo {
  title: string
  titleControl?: React.ReactNode
  mobileTitleControl?: React.ReactNode
  mobileHeaderControl?: React.ReactNode
  desktopHeaderControl?: React.ReactNode
  remainingSends?: number
  inviteHref?: string
  isDashboard?: boolean
  onAddGuest?: (method: AddGuestMethod) => void
}

export const ShellPageContext = createContext<(info: ShellPageInfo | null) => void>(() => {})

export function useShellPage(info: ShellPageInfo): void {
  const setInfo = useContext(ShellPageContext)
  const {
    title,
    titleControl,
    mobileTitleControl,
    mobileHeaderControl,
    desktopHeaderControl,
    remainingSends,
    inviteHref,
    isDashboard,
    onAddGuest,
  } = info
  useEffect(() => {
    setInfo({
      title,
      titleControl,
      mobileTitleControl,
      mobileHeaderControl,
      desktopHeaderControl,
      remainingSends,
      inviteHref,
      isDashboard,
      onAddGuest,
    })
    return () => setInfo(null)
  }, [
    setInfo,
    title,
    titleControl,
    mobileTitleControl,
    mobileHeaderControl,
    desktopHeaderControl,
    remainingSends,
    inviteHref,
    isDashboard,
    onAddGuest,
  ])
}

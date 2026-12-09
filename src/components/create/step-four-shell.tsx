'use client'

import { AuthenticatedCreationShell } from './authenticated-creation-shell'

interface StepFourShellProps {
  title: string
  children: React.ReactNode
  contentClassName?: string
}

export function StepFourShell({
  title,
  children,
  contentClassName,
}: StepFourShellProps): React.JSX.Element {
  return (
    <AuthenticatedCreationShell title={title} currentStep={4} contentClassName={contentClassName}>
      {children}
    </AuthenticatedCreationShell>
  )
}

'use client'

import * as ToastPrimitive from '@radix-ui/react-toast'

import { useToast } from '@/hooks/use-toast'
import { Toast } from './toast'

/**
 * Toaster — mounts the Radix ToastProvider + viewport once and renders the
 * shared toast queue from `useToast` (recreated from base-toaster.vue). Place a
 * single instance at the app root (the shell mounts it).
 */
export function Toaster() {
  const { toasts, dismiss } = useToast()

  return (
    <ToastPrimitive.Provider>
      {toasts.map((toast) => (
        <Toast key={toast.id} toast={toast} onDismiss={() => dismiss(toast.id)} />
      ))}

      {/* The viewport itself must not intercept clicks outside notifications. */}
      <ToastPrimitive.Viewport className="pointer-events-none fixed right-0 bottom-0 z-[60] flex w-full max-w-sm flex-col gap-3 p-4 outline-none md:right-[90px] [&>*]:pointer-events-auto" />
    </ToastPrimitive.Provider>
  )
}

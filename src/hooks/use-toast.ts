'use client'

import { useSyncExternalStore } from 'react'

/**
 * Toast notifications have no dedicated Figma symbol, so the look is a
 * deliberate, system-consistent design: it reuses the status color tokens
 * (success/error/primary) and the section shadow.
 *
 * `useToast` is the single source of truth for active toasts. Any component can
 * call `show(...)`; a single <Toaster /> mounted at the app root renders the
 * queue. State is module-level so every caller shares the same queue — the
 * React equivalent of the Vue module-level `ref` singleton
 * (apps/frontend/app/composables/use-toast.ts), exposed via useSyncExternalStore
 * so consumers do not need a context provider.
 */
export type ToastStatus = 'success' | 'error' | 'info'

export interface ToastItem {
  id: number
  title?: string
  description: string
  status: ToastStatus
  duration: number
}

export interface ShowToastOptions {
  title?: string
  description: string
  status?: ToastStatus
  duration?: number
}

const DEFAULT_DURATION = 5000

// Module-level singleton queue shared across all callers.
let toasts: ToastItem[] = []
let nextId = 0
const listeners = new Set<() => void>()

function emit(): void {
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function getSnapshot(): ToastItem[] {
  return toasts
}

// SSR snapshot: the queue is always empty on the server (toasts are client-only).
function getServerSnapshot(): ToastItem[] {
  return toasts
}

function show(options: ShowToastOptions): number {
  const id = nextId++
  toasts = [
    ...toasts,
    {
      id,
      title: options.title,
      description: options.description,
      status: options.status ?? 'info',
      duration: options.duration ?? DEFAULT_DURATION,
    },
  ]
  emit()
  return id
}

function dismiss(id: number): void {
  const next = toasts.filter((toast) => toast.id !== id)
  if (next.length !== toasts.length) {
    toasts = next
    emit()
  }
}

export function useToast() {
  const activeToasts = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)

  return {
    toasts: activeToasts,
    show,
    dismiss,
    // Convenience helpers for the common statuses.
    success: (description: string, title?: string) =>
      show({ description, title, status: 'success' }),
    error: (description: string, title?: string) => show({ description, title, status: 'error' }),
    info: (description: string, title?: string) => show({ description, title, status: 'info' }),
  }
}

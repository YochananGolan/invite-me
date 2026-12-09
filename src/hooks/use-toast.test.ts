import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'

import { useToast } from './use-toast'

/**
 * The toast queue is a module-level singleton shared across every caller, so it
 * survives between tests. Each test resets it by dismissing whatever is left in
 * the queue (reading the current ids through the hook and dismissing them). We
 * reset here rather than via vi.resetModules()/dynamic import so the assertions
 * exercise the real singleton the app uses, not a fresh per-test copy.
 */
beforeEach(() => {
  const { result } = renderHook(() => useToast())
  act(() => {
    for (const toast of [...result.current.toasts]) {
      result.current.dismiss(toast.id)
    }
  })
})

describe('useToast', () => {
  it('show enqueues a toast', () => {
    const { result } = renderHook(() => useToast())

    act(() => {
      result.current.show({ description: 'Saved' })
    })

    expect(result.current.toasts).toHaveLength(1)
    expect(result.current.toasts[0]?.description).toBe('Saved')
  })

  it('success enqueues a toast with success status', () => {
    const { result } = renderHook(() => useToast())

    act(() => {
      result.current.success('Done')
    })

    expect(result.current.toasts).toHaveLength(1)
    expect(result.current.toasts[0]?.status).toBe('success')
  })

  it('error and info set their respective status', () => {
    const { result } = renderHook(() => useToast())

    act(() => {
      result.current.error('Boom')
      result.current.info('FYI')
    })

    const statuses = result.current.toasts.map((toast) => toast.status)
    expect(statuses).toEqual(['error', 'info'])
  })

  it('show without an explicit status defaults to info', () => {
    const { result } = renderHook(() => useToast())

    act(() => {
      result.current.show({ description: 'No status given' })
    })

    expect(result.current.toasts[0]?.status).toBe('info')
  })

  it('show without a duration applies the default duration (5000ms)', () => {
    const { result } = renderHook(() => useToast())

    act(() => {
      result.current.show({ description: 'Default duration' })
    })

    expect(result.current.toasts[0]?.duration).toBe(5000)
  })

  it('honors an explicit duration', () => {
    const { result } = renderHook(() => useToast())

    act(() => {
      result.current.show({ description: 'Custom duration', duration: 1200 })
    })

    expect(result.current.toasts[0]?.duration).toBe(1200)
  })

  it('dismiss removes the toast with the given id', () => {
    const { result } = renderHook(() => useToast())

    let id = -1
    act(() => {
      id = result.current.show({ description: 'To be dismissed' })
    })
    expect(result.current.toasts).toHaveLength(1)

    act(() => {
      result.current.dismiss(id)
    })
    expect(result.current.toasts).toHaveLength(0)
  })
})

'use client'

/**
 * THROWAWAY SPIKE — M2-03 Fabric.js editor de-risking (GitHub issue #13).
 *
 * This route exists ONLY to validate that Fabric.js can back the real
 * invitation editor. It is NOT production code and must not be linked from any
 * product route. See docs/fabric-spike-findings.md for the verdict.
 *
 * Why this file is a thin client wrapper:
 * - Fabric needs `window`/DOM, so the heavy component must never render on the
 *   server. `next/dynamic` with `{ ssr: false }` keeps Fabric out of SSR.
 * - Loading the heavy component through a dynamic import also keeps Fabric in a
 *   route-local chunk, so it never enters a shared/first-load bundle and the
 *   public RSVP page never pays for the editor engine (bundle-isolation rule).
 */

import dynamic from 'next/dynamic'

import { Spinner } from '@/components/base/spinner'

// Dynamic, client-only import: the Fabric engine loads in a route chunk, lazily.
const FabricSpike = dynamic(() => import('@/components/spike/fabric-spike'), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center py-16">
      <Spinner className="size-8 text-primary" label="Loading spike editor" />
    </div>
  ),
})

export default function SpikeEditorPage() {
  return <FabricSpike />
}

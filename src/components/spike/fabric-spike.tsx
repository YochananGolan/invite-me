'use client'

/**
 * ============================================================================
 * THROWAWAY SPIKE — M2-03 Fabric.js editor de-risking (GitHub issue #13).
 * ============================================================================
 * This component is a DISPOSABLE prototype. It is NOT the real invitation
 * editor and must not be reused as-is in product code. Its only job is to
 * exercise every capability the real editor needs so the findings doc
 * (docs/fabric-spike-findings.md) can give a grounded verdict on Fabric.js.
 *
 * Architecture rules this spike demonstrates (and the real editor must keep):
 * - The live Fabric canvas and Fabric objects live in `useRef`, NEVER in React
 *   state. Fabric mutates its objects imperatively on every drag/resize; piping
 *   that through React reactivity would thrash renders and fight Fabric's own
 *   object model. React state here holds UI-level values only (status text,
 *   a serialized-JSON preview string, a selection summary).
 * - The canvas is created in a single `useEffect` and disposed in its cleanup.
 *   React 19 StrictMode double-invokes effects in dev; an init guard plus a
 *   proper dispose make init/dispose idempotent so there is no double-init and
 *   no leaked canvas/DOM listeners on unmount.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { Canvas, FabricImage, FabricObject, Textbox } from 'fabric'

import { Button } from '@/components/base/button'

// Fixed design surface for the spike. The real editor will derive this from the
// invitation document model; here a constant keeps the serialization round-trip
// deterministic and easy to reason about.
const CANVAS_WIDTH = 480
const CANVAS_HEIGHT = 640

// A remote host already allow-listed in next.config.js images.remotePatterns.
// Used to exercise the CORS/crossOrigin path that later gates PNG export.
const SAMPLE_IMAGE_URL = 'https://images.unsplash.com/photo-1519741497674-611481863552?w=400&q=60'

// Sample strings that cover the scripts the invitation editor must render:
// pure Hebrew (RTL), pure Latin (LTR), and a mixed Hebrew/Latin/numbers line
// where bidi ordering is the interesting case.
const SAMPLE_TEXTS = {
  hebrew: 'הוזמנתם לחתונה',
  latin: 'Save the Date',
  mixed: 'אולם Grand Hall · 20:30 · 15.6',
} as const

export default function FabricSpike() {
  // DOM node for Fabric to attach to. Fabric reads this element imperatively.
  const canvasElRef = useRef<HTMLCanvasElement | null>(null)
  // The live Fabric canvas instance. Held in a ref so it never triggers React
  // renders and survives across renders without being recreated.
  const fabricRef = useRef<Canvas | null>(null)

  // UI-only state (safe in React): status line, selection summary, JSON preview,
  // the exported PNG data URL, and the text direction toggle for the RTL check.
  const [status, setStatus] = useState('Initializing canvas…')
  const [selectionSummary, setSelectionSummary] = useState('None')
  const [jsonPreview, setJsonPreview] = useState('')
  const [pngUrl, setPngUrl] = useState('')
  const [isRtl, setIsRtl] = useState(true)
  const [exportMultiplier, setExportMultiplier] = useState(2)

  // Reflect the current selection into UI state. Reads from Fabric imperatively;
  // we only push a small, serializable summary into React.
  const refreshSelection = useCallback(() => {
    const canvas = fabricRef.current
    if (!canvas) return
    const active = canvas.getActiveObjects()
    if (active.length === 0) {
      setSelectionSummary('None')
      return
    }
    setSelectionSummary(active.map((obj) => obj.type).join(', '))
  }, [])

  useEffect(() => {
    // StrictMode init guard: if the first mount's effect already created a
    // canvas and the double-invoked run arrives before cleanup, bail out so we
    // never bind two Fabric canvases to the same <canvas> element.
    if (fabricRef.current) return
    const el = canvasElRef.current
    if (!el) return

    const canvas = new Canvas(el, {
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      backgroundColor: '#ffffff',
      preserveObjectStacking: true,
    })
    fabricRef.current = canvas

    // Selection events keep the React summary in sync without storing objects.
    canvas.on('selection:created', refreshSelection)
    canvas.on('selection:updated', refreshSelection)
    canvas.on('selection:cleared', refreshSelection)

    // Font-load-vs-render timing (stack-decision criterion #2): Fabric measures
    // text with the browser's current fonts. If Heebo has not loaded yet, the
    // first measure/render uses a fallback and the glyph metrics shift once the
    // webfont arrives. We wait for `document.fonts.ready` and explicitly load
    // Heebo, then force a re-render so metrics are correct from the first paint.
    let cancelled = false
    const ensureFontsThenReady = async () => {
      try {
        await document.fonts.load('16px Heebo')
        await document.fonts.ready
      } catch {
        // Font loading is best-effort in the spike; Fabric still renders with a
        // fallback face. The real editor should surface this, not swallow it.
      }
      if (cancelled || fabricRef.current !== canvas) return
      canvas.requestRenderAll()
      setStatus('Canvas ready. Heebo loaded; add objects to exercise Fabric.')
    }
    void ensureFontsThenReady()

    // Cleanup: dispose the Fabric canvas and null the ref so a StrictMode remount
    // (or a route-away unmount) starts clean with no leaked listeners/DOM.
    return () => {
      cancelled = true
      canvas.off('selection:created', refreshSelection)
      canvas.off('selection:updated', refreshSelection)
      canvas.off('selection:cleared', refreshSelection)
      void canvas.dispose()
      if (fabricRef.current === canvas) fabricRef.current = null
    }
  }, [refreshSelection])

  // --- Capability 2: editable text (Hebrew / Latin / mixed) with Heebo + RTL ---
  const addText = useCallback(
    (key: keyof typeof SAMPLE_TEXTS) => {
      const canvas = fabricRef.current
      if (!canvas) return
      const text = new Textbox(SAMPLE_TEXTS[key], {
        left: 60,
        top: 80 + canvas.getObjects().length * 20,
        width: 320,
        fontSize: 28,
        fontFamily: 'Heebo',
        fill: '#111111',
        // `direction` + alignment drive Fabric's bidi handling; the toggle lets
        // us eyeball RTL vs LTR ordering for the mixed string.
        direction: isRtl ? 'rtl' : 'ltr',
        textAlign: isRtl ? 'right' : 'left',
      })
      canvas.add(text)
      canvas.setActiveObject(text)
      canvas.requestRenderAll()
      refreshSelection()
    },
    [isRtl, refreshSelection],
  )

  // --- Capability 3: image from URL + from file upload; background color/image ---
  const addImageFromUrl = useCallback(async () => {
    const canvas = fabricRef.current
    if (!canvas) return
    setStatus('Loading remote image (crossOrigin=anonymous)…')
    try {
      // crossOrigin matters: without it a remote image taints the canvas and a
      // later toDataURL throws a SecurityError. This is the export gate.
      const img = await FabricImage.fromURL(SAMPLE_IMAGE_URL, {
        crossOrigin: 'anonymous',
      })
      img.scaleToWidth(240)
      img.set({ left: 80, top: 200 })
      canvas.add(img)
      canvas.setActiveObject(img)
      canvas.requestRenderAll()
      setStatus('Remote image added.')
    } catch {
      setStatus('Remote image failed (likely CORS). See findings on crossOrigin.')
    }
  }, [])

  const addImageFromFile = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const canvas = fabricRef.current
    const file = event.target.files?.[0]
    if (!canvas || !file) return
    // Object URL avoids a base64 round-trip; local files are same-origin so
    // they never taint the canvas (export stays clean).
    const objectUrl = URL.createObjectURL(file)
    try {
      const img = await FabricImage.fromURL(objectUrl)
      img.scaleToWidth(240)
      img.set({ left: 80, top: 200 })
      canvas.add(img)
      canvas.setActiveObject(img)
      canvas.requestRenderAll()
      setStatus('Uploaded image added.')
    } finally {
      URL.revokeObjectURL(objectUrl)
      // Reset the input so selecting the same file again re-fires onChange.
      event.target.value = ''
    }
  }, [])

  const setBackgroundColor = useCallback(() => {
    const canvas = fabricRef.current
    if (!canvas) return
    canvas.backgroundColor = '#fde7ef'
    canvas.requestRenderAll()
    setStatus('Background color set.')
  }, [])

  // --- Capability 4/5: transforms + layers + selection ---
  const bringForward = useCallback(() => {
    const canvas = fabricRef.current
    const active = canvas?.getActiveObject()
    if (!canvas || !active) return
    canvas.bringObjectForward(active)
    canvas.requestRenderAll()
  }, [])

  const sendBackward = useCallback(() => {
    const canvas = fabricRef.current
    const active = canvas?.getActiveObject()
    if (!canvas || !active) return
    canvas.sendObjectBackwards(active)
    canvas.requestRenderAll()
  }, [])

  const deleteSelection = useCallback(() => {
    const canvas = fabricRef.current
    if (!canvas) return
    const active = canvas.getActiveObjects()
    if (active.length === 0) return
    active.forEach((obj: FabricObject) => canvas.remove(obj))
    canvas.discardActiveObject()
    canvas.requestRenderAll()
    refreshSelection()
  }, [refreshSelection])

  // --- Capability 6: serialize whole canvas to JSON and restore (round-trip) ---
  const serialize = useCallback(() => {
    const canvas = fabricRef.current
    if (!canvas) return
    // toJSON() captures the full scene; this is the invitation document model.
    const json = canvas.toJSON()
    setJsonPreview(JSON.stringify(json, null, 2))
    setStatus('Serialized canvas to JSON.')
  }, [])

  const restore = useCallback(async () => {
    const canvas = fabricRef.current
    if (!canvas || !jsonPreview) return
    setStatus('Restoring from JSON…')
    // loadFromJSON returns a Promise in v6 and resolves once objects (and any
    // image sources) are rebuilt; render only after it resolves.
    await canvas.loadFromJSON(JSON.parse(jsonPreview))
    canvas.requestRenderAll()
    setStatus('Restored from JSON (round-trip).')
  }, [jsonPreview])

  // --- Capability 7: export canvas to PNG (toDataURL) with multiplier ---
  const exportPng = useCallback(() => {
    const canvas = fabricRef.current
    if (!canvas) return
    try {
      // multiplier scales output resolution (retina/print). Determinism and
      // tainted-canvas caveats are documented in the findings.
      const url = canvas.toDataURL({
        format: 'png',
        multiplier: exportMultiplier,
      })
      setPngUrl(url)
      setStatus(`Exported PNG at ${exportMultiplier}x.`)
    } catch {
      setStatus('PNG export failed (tainted canvas?). See findings on crossOrigin.')
    }
  }, [exportMultiplier])

  return (
    <div className="mx-auto max-w-5xl px-6 py-8">
      {/* Visible throwaway banner so no one mistakes this for the real editor. */}
      <div
        role="note"
        className="mb-6 rounded-md border border-accent bg-accent-light/20 px-4 py-3 text-sm text-neutral-900"
      >
        <strong className="font-bold">THROWAWAY SPIKE — M2-03.</strong> Fabric.js de-risking
        prototype (issue #13). Not production code; the real invitation editor is built separately.
        See docs/fabric-spike-findings.md.
      </div>

      <h1 className="mb-1 text-lg font-bold text-neutral-900">Fabric.js spike editor</h1>
      <p className="mb-6 text-sm text-neutral-600" aria-live="polite">
        Status: {status}
      </p>

      <div className="flex flex-col gap-6 lg:flex-row">
        <div className="shrink-0">
          {/* Fabric attaches to this element imperatively via the ref. */}
          <canvas
            ref={canvasElRef}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            className="rounded-md border border-neutral-300 shadow-section"
          />
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-6">
          {/* Capability 2: text */}
          <section className="space-y-2">
            <h2 className="text-sm font-bold text-neutral-600">Text (Heebo · RTL)</h2>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => addText('hebrew')}>Hebrew</Button>
              <Button onClick={() => addText('latin')}>Latin</Button>
              <Button onClick={() => addText('mixed')}>Mixed</Button>
              <Button variant="outline" onClick={() => setIsRtl((v) => !v)}>
                Direction: {isRtl ? 'RTL' : 'LTR'}
              </Button>
            </div>
          </section>

          {/* Capability 3: images + background */}
          <section className="space-y-2">
            <h2 className="text-sm font-bold text-neutral-600">Image &amp; background</h2>
            <div className="flex flex-wrap items-center gap-2">
              <Button onClick={() => void addImageFromUrl()}>Image from URL</Button>
              <label className="inline-flex cursor-pointer items-center rounded-[25px] border border-primary px-4 py-2 text-lg text-primary">
                Upload image
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => void addImageFromFile(e)}
                />
              </label>
              <Button variant="outline" onClick={setBackgroundColor}>
                Background color
              </Button>
            </div>
          </section>

          {/* Capabilities 4 & 5: transforms, layers, selection */}
          <section className="space-y-2">
            <h2 className="text-sm font-bold text-neutral-600">Layers &amp; selection</h2>
            <p className="text-sm text-neutral-600">Selected: {selectionSummary}</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={bringForward}>
                Bring forward
              </Button>
              <Button variant="outline" onClick={sendBackward}>
                Send backward
              </Button>
              <Button color="accent" onClick={deleteSelection}>
                Delete
              </Button>
            </div>
          </section>

          {/* Capability 6: serialization round-trip */}
          <section className="space-y-2">
            <h2 className="text-sm font-bold text-neutral-600">Serialize ↔ Restore</h2>
            <div className="flex flex-wrap gap-2">
              <Button onClick={serialize}>Serialize</Button>
              <Button variant="outline" onClick={() => void restore()}>
                Restore
              </Button>
            </div>
            {jsonPreview ? (
              <textarea
                readOnly
                value={jsonPreview}
                aria-label="Serialized canvas JSON"
                className="h-40 w-full rounded-md border border-neutral-300 p-2 font-mono text-xs"
              />
            ) : null}
          </section>

          {/* Capability 7: PNG export */}
          <section className="space-y-2">
            <h2 className="text-sm font-bold text-neutral-600">Export PNG</h2>
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-sm text-neutral-600">
                Multiplier
                <select
                  value={exportMultiplier}
                  onChange={(e) => setExportMultiplier(Number(e.target.value))}
                  className="ms-2 rounded-md border border-neutral-300 px-2 py-1 text-sm"
                >
                  <option value={1}>1x</option>
                  <option value={2}>2x</option>
                  <option value={3}>3x</option>
                </select>
              </label>
              <Button onClick={exportPng}>Export PNG</Button>
              {pngUrl ? (
                <a
                  href={pngUrl}
                  download="fabric-spike.png"
                  className="text-sm text-primary underline"
                >
                  Download PNG
                </a>
              ) : null}
            </div>
          </section>

          {/* Capability 8: touch/mobile — MANUAL checks only, labelled as such. */}
          <section className="space-y-1">
            <h2 className="text-sm font-bold text-neutral-600">Touch / mobile</h2>
            <p className="text-sm text-neutral-600">
              Touch drag/resize/rotate, the mobile on-screen keyboard for text editing, and
              scroll-vs-canvas gesture conflicts are MANUAL checks on a real device. They are NOT
              verified by headless runs — see the manual checklist in docs/fabric-spike-findings.md.
            </p>
          </section>
        </div>
      </div>
    </div>
  )
}

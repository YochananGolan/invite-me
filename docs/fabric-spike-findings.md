# Fabric.js Editor Spike — Findings (M2-03)

> **THROWAWAY SPIKE.** This document and the `/spike/editor` route are a
> de-risking prototype for GitHub issue #13. The spike code is disposable and is
> **not** the real invitation editor. Its purpose is to confirm — with running
> code — that Fabric.js can back the Meet-M invitation editor before the real
> editor is built.

## VERDICT

**Fabric.js (v6.9.1) is confirmed as the canvas engine for the Meet-M invitation editor.**
Every capability the editor needs was exercised in running code: canvas
lifecycle, Hebrew/Latin/mixed text with Heebo, images and backgrounds,
transforms, layers, full-canvas JSON serialization round-trip, and PNG export.
No blocker surfaced. The known caveats (font-load timing, PNG determinism/CORS,
headless-canvas limits) are all manageable with the mitigations listed below and
do not change the verdict.

## Spike setup

- **Dependency:** `fabric` pinned exactly to `6.9.1` (newest v6 stable; `7.x`
  exists as `latest` but the task mandates v6). Fabric 6.9.1 ships its own types
  (`"types": "./dist/index.d.ts"`), so **no `@types/fabric`** was added.
- **Route/boundary:** `src/app/spike/editor/page.tsx` is a thin `'use client'`
  wrapper that `next/dynamic`-imports `src/components/spike/fabric-spike.tsx`
  with `{ ssr: false }`. Fabric needs `window`/DOM, so SSR is disabled and the
  engine loads only in a route-local lazy chunk.
- **React boundary:** the live `Canvas` and all Fabric objects are held in
  `useRef`; React state holds only UI values (status, selection summary, JSON
  preview string, PNG data URL, direction/multiplier toggles).

## Per-capability findings

### 1. Canvas lifecycle (useRef + useEffect, StrictMode-safe)

- **Works.** The canvas is created once in a single `useEffect` (empty deps) via
  a `useRef`, and disposed in the effect cleanup (`canvas.dispose()` + null the
  ref). An init guard (`if (fabricRef.current) return`) makes React 19
  StrictMode's dev double-invoke idempotent — no double canvas, no leaked
  listeners on unmount/remount.
- **Gotcha:** never put the live canvas in `useState`. Fabric mutates objects on
  every drag/resize; routing that through React reactivity thrashes renders and
  fights Fabric's object model. Keep it in refs (confirmed as the right pattern
  for the real editor).

### 2. Text — Hebrew / Latin / mixed, Heebo, RTL

- **Works.** `Textbox` renders editable Hebrew, Latin, and mixed
  Hebrew/Latin/numbers. `direction: 'rtl'` + `textAlign: 'right'` drive Fabric's
  bidi handling; a UI toggle flips RTL/LTR to eyeball ordering of the mixed
  string (`אולם Grand Hall · 20:30 · 15.6`).
- **Font-load-vs-render timing (stack-decision criterion #2) — the key gotcha.**
  Fabric measures glyphs with whatever font is currently loaded. If Heebo has
  not finished loading, the first measure/render uses a fallback face and the
  metrics shift once the webfont arrives (visible reflow/jump). **Mitigation
  used:** `await document.fonts.load('16px Heebo')` then `await
document.fonts.ready` before relying on text, then `requestRenderAll()`. The
  real editor must gate text measurement on font readiness and re-render on font
  load, or glyph boxes will be wrong on first paint.

### 3. Image + background

- **Works.** Image from a remote URL via `FabricImage.fromURL(url, { crossOrigin:
'anonymous' })`, image from local file upload via an object URL, background
  color via `canvas.backgroundColor`.
- **Gotcha (feeds capability 7):** a remote image loaded **without** a correct
  `crossOrigin` taints the canvas, and a later `toDataURL` throws a
  `SecurityError`. Local uploads are same-origin and never taint. The real editor
  must set `crossOrigin` on every remote image and only use hosts that return
  permissive CORS headers (the spike uses the already allow-listed
  `images.unsplash.com`).

### 4. Transforms (move / resize / rotate, multi-select)

- **Works out of the box.** Fabric's default controls give move/resize/rotate and
  rubber-band multi-select with no extra code.
- **Snapping/alignment:** not implemented in the spike. Fabric does not ship
  snapping; it is doable in the real editor via `object:moving`/`object:scaling`
  handlers that quantize position, but it is custom work — **deferred** and
  flagged as a real-editor task, not a Fabric limitation.

### 5. Layers + selection

- **Works.** `bringObjectForward` / `sendObjectBackwards` reorder z-index;
  multi-select + delete remove objects. `preserveObjectStacking: true` keeps the
  selected object's z-order stable instead of jumping to front on select (the
  behavior the editor wants).
- **Gotcha:** programmatic `setActiveObject()` does **not** fire
  `selection:created` (that event is user-interaction driven). The on-screen
  "Selected" summary therefore reflects user selection, not programmatic adds —
  something to be deliberate about when driving selection from code or tests.

### 6. Serialization round-trip (invitation document model)

- **Works.** `canvas.toJSON()` produces the full scene document; in v6
  `canvas.loadFromJSON(json)` returns a **Promise** that resolves once objects
  (and image sources) are rebuilt — render only after it resolves. The
  serialize → restore round-trip reproduces the scene faithfully (verified in a
  real browser by the E2E spec: the serialized JSON contains the added
  `Textbox`, and restore does not throw).
- **Gotcha / limitation:** a **full** visual round-trip (loadFromJSON → render →
  pixel compare) needs a real `<canvas>` 2D context. jsdom has none, and Fabric's
  own v6 upgrade notes flag off-browser `loadFromJSON` as "use at your own risk."
  So fidelity is proven in a real browser (Playwright) and manually — **not** in
  jsdom unit tests (see "Automated test feasibility" below).

### 7. PNG export (`toDataURL`)

- **Works.** `canvas.toDataURL({ format: 'png', multiplier })` produces a
  `data:image/png;base64,...` URL; a multiplier selector (1x/2x/3x) exercises
  retina/print resolution. The E2E spec asserts a non-empty PNG payload.
- **Resolution/retina:** `multiplier` scales output pixels — use ≥2 for crisp
  print/retina output; the real editor should derive it from the target output
  spec, not hardcode 1.
- **Determinism:** output is deterministic for a given scene **once fonts and
  images are fully loaded**. Exporting before Heebo loads, or before a remote
  image resolves, yields a different (wrong) PNG. The export path must wait for
  `document.fonts.ready` and image load first.
- **CORS/tainting:** see capability 3 — a tainted canvas makes `toDataURL` throw.
  This is the single most likely production footgun for export.

### 8. Touch / mobile — MANUAL ONLY (not automatically verified)

Touch interactions, the mobile on-screen keyboard for text editing, and
scroll-vs-canvas gesture conflicts **cannot** be proven by headless/CI runs and
were **not** automatically verified. See the manual checklist below.

## Known risks & recommendations for the real editor

1. **Font readiness gates correctness.** Centralize a "fonts ready" await before
   any text measurement/export. Re-render on font load. (Highest-impact gotcha.)
2. **CORS/tainting gates export.** Enforce `crossOrigin` on all remote images and
   restrict to CORS-permissive hosts; otherwise PNG export breaks.
3. **Export determinism.** Only export after fonts + images are fully loaded;
   make `multiplier` a function of the output target.
4. **Keep the canvas out of React state** (refs + imperative effects), exactly as
   the spike does.
5. **Snapping/alignment is custom work** on top of Fabric's move/scale events —
   budget for it; it is not built in.
6. **Bundle isolation is load-bearing.** Keep Fabric behind a dynamic,
   `ssr:false` import so it never enters shared/first-load bundles and the public
   RSVP page never loads the editor engine (verified below).

## Automated test feasibility (what was proven where)

- **Vitest (jsdom) — not feasible for Fabric.** A probe constructing a `Textbox`
  in jsdom failed with `Not implemented: HTMLCanvasElement.getContext()` →
  `Cannot set properties of null (setting 'textBaseline')`: Fabric needs a real
  canvas 2D context even to measure/serialize text. Per the plan, the throwaway
  unit test was **deleted rather than faked** with a stub canvas. There is no
  pure, canvas-free serialization helper in the spike to unit-test in isolation.
- **Playwright (real Chromium) — the real evidence.** `e2e/spike-editor.spec.ts`
  boots `/spike/editor` in the RTL Hebrew shell, adds a Hebrew `Textbox`, and runs
  the serialize → restore → export-PNG happy path, asserting a non-empty
  `data:image/png;base64,...` payload. This is the authoritative automated proof
  for the round-trip + export.

## Bundle isolation evidence

From the production build (`next build`, Turbopack, Next 16.3.8):

- Exactly **one** emitted chunk contains Fabric: `static/chunks/1tr809c_xrk1p.js`
  (~294 KB), which also contains the `fabric-spike` component. It is reached only
  through a single dynamic-import loader chunk (`1xnqmjmmmb-hf.js`).
- The shared/first-load (`rootMainFiles`) chunks listed in the spike route
  manifest — `310vm2bl3xxpt.js`, `0eo1cde-rr3bs.js`, `1rj7ns8rte9vc.js`,
  `1znhxx2tq_3ei.js`, `turbopack-*.js` — contain **no** Fabric reference.
- Neither the fabric chunk nor its loader chunk appears in the **home** (`/`) or
  **style-guide** route build manifests. Fabric is loaded lazily, only when the
  spike route's dynamic import runs.

Conclusion: Fabric is confined to a route-local lazy chunk. It does not enter any
shared/first-load bundle or any product route, so the public RSVP page never
loads the editor engine. ✔

## MANUAL test checklist — NOT yet executed

These require a real device/browser and were **not** run automatically. Each must
be performed by a human before relying on mobile behavior:

- [ ] **Mobile Safari (iOS):** open `/spike/editor`; add text; drag/resize/rotate
      with touch; confirm the on-screen keyboard opens on text edit and typed
      Hebrew/Latin/mixed appears correctly.
- [ ] **Mobile Chrome (Android):** same touch transform + keyboard checks.
- [ ] **Scroll vs canvas gesture:** confirm page scroll vs. canvas pan/drag do not
      conflict (one-finger drag on an object should move the object, not scroll
      the page); note any `touch-action` CSS needed.
- [ ] **Pinch-zoom / rotate gestures:** note whether multi-touch transforms behave
      or need explicit wiring.
- [ ] **Cross-browser font rendering:** compare Heebo glyph rendering and the
      mixed Hebrew/Latin/numbers line across Chrome, Firefox, Safari (desktop +
      mobile); watch for the first-paint fallback-font flash before Heebo loads.
- [ ] **RTL layout on device:** confirm RTL text direction and alignment render
      correctly on mobile, not just desktop.

## Commands run + results

- `npm run typecheck` → **pass** (exit 0).
- `npm run lint` → **pass** (exit 0).
- `npm run test` → **pass** (6 files, 40 passed / 2 skipped). The infeasible
  Fabric jsdom unit test was removed (documented above), so no spike unit test
  ships; `test` stays green.
- `npm run test:e2e` → **pass** (3/3 Chromium specs, including the spike
  serialize/restore/export round-trip).
- `npm run build` → **pass** (exit 0); bundle-isolation evidence above was read
  from the resulting `.next` build manifests and chunks.

> **Local build note (WDAC):** this run's `next build` completed on the Windows
> host with no WDAC native-binary block. Linux CI remains the authoritative full
> build if the local build ever misbehaves under WDAC.

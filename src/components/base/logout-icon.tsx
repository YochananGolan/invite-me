import * as React from 'react'

/**
 * LogoutIcon — the shared door/arrow logout glyph.
 *
 * Extracted verbatim from the desktop top bar's inline logout `<svg>` so the
 * desktop and mobile logout controls render a byte-identical icon (no icon
 * package in the project; icons are hand-drawn inline SVGs). Defaults to
 * `size-4`; callers may override `className` (and any other SVG prop).
 */
export function LogoutIcon({
  className = 'size-4',
  ...props
}: React.SVGProps<SVGSVGElement>): React.JSX.Element {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true" {...props}>
      <path
        d="M14 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2v-2M9 12h12m0 0-3-3m3 3-3 3"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

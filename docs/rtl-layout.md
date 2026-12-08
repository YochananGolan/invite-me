# RTL/LTR layout convention

Meet-M is currently Hebrew-first, but layout code must support both RTL and LTR
without per-language component rewrites.

## Default rule

The document direction is the single locale authority. Set `lang` and `dir` on
the root `<html>` element and let components inherit them. Do not repeat
`dir="rtl"` on ordinary page or component wrappers.

Build DOM order from semantic reading order. Flexbox and Grid then mirror that
order through the inherited document direction:

- in RTL, inline start is the physical right edge;
- in LTR, inline start is the physical left edge;
- `flex-row` follows that inline direction;
- for `flex-col`, `items-start` aligns to the locale's inline start.

Use logical utilities by default: `start-*`, `end-*`, `ms-*`, `me-*`, `ps-*`,
`pe-*`, `border-s-*`, `border-e-*`, `text-start`, `items-start`, and
`justify-start`/`justify-end` when the design should mirror with the locale.

## Physical geometry

Use physical `left-*`, `right-*`, `ml-*`, `mr-*`, `border-l-*`, or `border-r-*`
only when the design explicitly fixes an element to a physical side and it must
not mirror. Typical examples are image crops, decorative artwork, or an
approved sidebar that is specified to stay on one physical edge. Add a short
comment explaining the physical requirement.

Do not use `flex-row-reverse`, local `dir="ltr"`, or `order-*` merely to repair
an RTL layout. Those tools are allowed when the content's semantic order really
is reversed or a fixed-direction sub-layout is intentional; document that
exception next to the container.

For user-generated or unknown-direction text, use `dir="auto"` at the text
boundary. Do not use `dir="auto"` as a page-layout mechanism.

## Review and verification

For every new horizontal layout:

1. Check that DOM order matches reading and focus order.
2. Verify the component under both `dir="rtl"` and `dir="ltr"`.
3. Check mixed Hebrew, Latin, and numeric content.
4. Compare physical exceptions against the exact Figma node.
5. Add coordinate or visual assertions for important shell/layout boundaries.

Existing pixel-matched screens are migrated only when they are explicitly in
scope and can be compared against their approved Figma nodes. Do not perform a
global mechanical replacement of direction or alignment utilities.

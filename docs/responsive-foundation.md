# Responsive foundation

This document describes the shared responsive foundation for the Meet-M
frontend: the named breakpoint tokens, fluid public-page container, the
`useBreakpoint` hook, the shared mobile tab bar, the role of `AppShell`, and
the RTL logical-property convention.

The public landing and marketing pages now use this foundation for the space
between the approved 360px and 1920px Figma frames. The editor and guest flow
remain independent layouts and require their own responsive pass on `dev`.

## Named breakpoints and Figma-frame mapping

The shared navigation and auth surface have a **desktop/mobile switch point:
`md` = 768px**. That is the Tailwind v4 default `md`, the auth modal runtime
boundary (`(min-width: 768px)`), and the one the `useBreakpoint` hook exposes.
Content layout can have additional, component-local breakpoints when its columns
no longer fit; those do not change the navigation or auth switch.

`src/app/globals.css` (the Tailwind v4 `@theme` block) names three tokens:

| Token                  | Value             | Meaning                                             |
| ---------------------- | ----------------- | --------------------------------------------------- |
| `--breakpoint-md`      | `48rem` (768px)   | Product desktop/mobile **switch point**.            |
| `--breakpoint-mobile`  | `22.5rem` (360px) | Figma **mobile** art-board width (reference only).  |
| `--breakpoint-desktop` | `120rem` (1920px) | Figma **desktop** art-board width (reference only). |

Important:

- `--breakpoint-md: 48rem` is identical to the Tailwind default `md`, so every
  existing `md:` utility already resolves to 768px. Naming it here is
  documentation; it does **not** move any switch point.
- `mobile` (360) and `desktop` (1920) are the Figma design-frame widths, **not**
  switch points. They exist for reference and to anchor visual QA viewports.
- Do **not** add `sm`/`lg`/`xl` overrides to `@theme`: that would change in-use
  boundaries. Public content uses local breakpoints based on available space.

## Fluid public-page layout

`src/app/globals.css` defines two shared container classes:

- `.page-container`: a centered 1570px maximum-width content region with a
  symmetric, fluid inline gutter of 15–32px. At the 360px Figma frame, its
  usable width is 330px; at 1920px, it is 1570px.
- `.page-container-from-tablet`: full bleed on mobile, then the same centered
  container from 768px upward. The landing information photos and marketing
  hero photos need that full-bleed mobile treatment.

These are layout primitives, not alternate versions of the Figma artboards.
Text remains at readable CSS font sizes; do not scale an entire 1920px canvas
with `scale()` or `transform` to make it fit a tablet. Images may change size
while preserving aspect ratio and deliberate `object-fit` crops.

The `(marketing)` layout owns the shared light texture behind every public
page, including the landing, informational routes, and template selection.
It fades through the first 544px on desktop and 360px on mobile. The fixed
mobile header uses the same crop and fade so its two rows meet the page
texture without a hard horizontal cutoff.

The landing and template card grids use 2 columns on phones, 3 from 600px,
4 from 900px, and 5 from 1200px. The hero and steppers adjust separately at their own
content-fit boundaries. The 360px mobile and 1920px desktop frames remain the
approved visual anchors; intermediate widths are interpolated layouts.

On template selection, the event-type selector and creation steps share one
row from 768px upward. Their text and step badges shrink at intermediate
widths; the stepper uses the remaining space instead of a fixed 698px width.
Below 768px the selector stays in the mobile header above the steps.

Responsive review checks widths 320, 360, 390, 768, 820, 1024, 1280, 1440,
and 1920px, plus phone/tablet landscape. Check for horizontal overflow,
overlapping controls, legible text, image crops, RTL reading order, and reflow
under browser zoom. Visual sign-off belongs to the product owner/designer.

The focused geometry check runs with
`pnpm exec playwright test --config playwright.responsive.config.ts`; its
configuration starts the public site locally on port 3105. Run visual review
against that port or a deployed preview of the responsive branch.

## `useBreakpoint` hook

`src/hooks/use-breakpoint.ts` exposes named, SSR-safe responsive flags built on
top of the existing `useMediaQuery` primitive (which stays the low-level store):

```ts
const { isDesktop, isMobile } = useBreakpoint()
```

- `isDesktop` is `true` at or above the md (768px) line; `isMobile` is its
  inverse.
- The 768px query lives once in `MD_QUERY` (exported), tied to `--breakpoint-md`
  and the auth modal query — no inlined magic string.
- SSR snapshot is mobile-first (`isDesktop = false` on the server), inherited
  from `useMediaQuery`; the first client paint hydrates from the real
  `matchMedia` result and re-renders on `change`.

`src/components/auth/auth-modal.tsx` consumes `useBreakpoint` for its
desktop-modal vs mobile-sheet surface. The migration is byte-for-byte equivalent
to the previous inline `useMediaQuery('(min-width: 768px)')` call.

## Shared mobile tab bar

The mobile bottom tab bar (icon-over-label, five items) was previously
duplicated: the five nav-icon SVGs and the bar markup were copied verbatim in
both `shell/app-shell.tsx` and `auth/auth-mobile-chrome.tsx`.

It is now one source:

- `src/components/shell/nav-icons.tsx` — the five icon components
  (`IconHome`/`IconTools`/`IconPricing`/`IconGuide`/`IconContact`), extracted
  verbatim.
- `src/components/shell/mobile-tab-bar.tsx` — `MobileTabBar`, plus the shared
  `MOBILE_TAB_LABELS` (sourced from `he.header.*`, with the guide item as the
  literal `'הדרכה'`) and `MOBILE_TAB_ICONS` maps.

`MobileTabBar` is parameterized so each caller reproduces its **own** prior DOM
exactly — "visually identical" means identical to each component's previous
output, not making the two bars look the same as each other:

| Caller                   | `mode`   | wrapper                 | labels    | active state                                       |
| ------------------------ | -------- | ----------------------- | --------- | -------------------------------------------------- |
| `app-shell.tsx`          | `link`   | `z-30` + `md:hidden`    | `text-sm` | none                                               |
| `auth-mobile-chrome.tsx` | `static` | `z-10` (no `md:hidden`) | default   | Home active: `text-danger` + `aria-current="page"` |

Both `app-shell.tsx` and `auth-mobile-chrome.tsx` consume this component.

## `AppShell` as the authenticated product frame

`AppShell` (`src/components/shell/app-shell.tsx`) is the intended responsive
frame for authenticated product screens: inline header nav + footer on desktop,
the shared `MobileTabBar` at the bottom on mobile. `/style-guide` renders inside
it today (`src/app/(app)/layout.tsx`).

Landing (`/`) and auth intentionally keep their own bespoke chrome right now and
are **not** re-routed through `AppShell`. They adopt shared foundation pieces as
they are next touched — the auth mobile frame already consumes the shared
`MobileTabBar`. Do not restructure landing/auth to force them through `AppShell`
outside an assigned task.

## RTL logical-property convention (go-forward only)

New or edited component code uses **logical** properties so layout flips
correctly between RTL (the app default, `dir="rtl"`) and LTR:

- margins/padding: `ms-*` / `me-*` / `ps-*` / `pe-*` (not `ml`/`mr`/`pl`/`pr`)
- insets/positioning: `start-*` / `end-*` (not `left-*` / `right-*`)
- direction-neutral utilities (`inset-x-*`, `flex`, `justify-around`,
  `text-center`) need no change — `MobileTabBar` already uses only these.

Keep **physical** edges (`right-*` / `left-*`) only where a position is
intentionally direction-fixed, and add a comment explaining why. The canonical
example is `src/components/base/drawer.tsx` (~lines 40–50): the drawer pins to a
physical `right-0` on purpose so the Figma right-side panel stays on the right
regardless of text direction (logical `end` would resolve to the left in RTL).

This is a **convention only** — do not mass-rewrite existing physical props in
`app-shell`/`auth`/`landing`. Apply the rule to new/edited code.

## Shell responsive test

A Playwright spec verifies the AppShell switch deterministically (role/visibility
assertions, no screenshots):

- `e2e/shell-responsive.spec.ts` loads `/style-guide` and asserts:
  - at 1920×1080: footer visible, mobile bottom bar hidden;
  - at 360×770: mobile bottom bar visible with its five items, footer hidden.
- `playwright.shell.config.ts` targets a manually-started dev server on **port
  3102** with no `webServer` block (port 3000 is the owner's dev server; 3101 is
  the auth-preview config).

Run it:

```bash
npm run dev -- -p 3102
# in another shell:
npx playwright test --config playwright.shell.config.ts
```

Unit coverage: `src/hooks/use-breakpoint.test.ts` (hook flags + change event) and
`src/components/shell/mobile-tab-bar.test.tsx` (labels, link vs static mode,
active state, axe). Both new source files are added to the Vitest coverage
`include` list without lowering thresholds.

## Designer review — 2026-10-18 (main)

- Hero uses circular bottom corners matching the 636 × 474 Figma frame (754:10616). Its price row fills the remaining text column height and is vertically centered.
- Landing information blocks remain side by side from 768px; photos, gaps, badges and text adapt to available width. Photos retain the 283:410 aspect ratio without stretching to the text height; icon artwork scales with its badge. Mobile retains its approved stacked layout.
- Prices keeps the photo at RTL start beside the content from 768px. At intermediate widths the two text sections stack beside the photo; from 1200px all three columns share one row. The photo aligns with the title underline at RTL start, with a 34px vertical gap below it and retains its full aspect ratio on mobile.
- BrandLogo is the shared ring, mark and wordmark used by header, auth chrome, sidebar and footer. FooterLogoBadge remains a compatibility re-export. The landing hero retains its separate artwork.
- Footer bottom padding is 50px, matching the 50px spacing above the footer content. The public prices shell grows above the footer on tall viewports.
- Reference file WwKkbiosGan7J4auhjW01a was inaccessible through Figma MCP; mobile prices was checked against the supplied screenshot.
- Verification: typegen, TypeScript, targeted ESLint and 18 existing component tests; browser geometry at 390, 768, 1024, 1280, 1440 and 1920px.

## Footer viewport-height regression

MarketingPageLayout shares the public content/footer column across contact, guides, management tools and prices. Its footer wrapper uses margin-top: auto so spare height in PublicPageShell remains before the footer, preserving the intentional 50px bottom padding. Previously, content wrappers on contact/guides/tools did not grow with their parent, leaving 736–986px after the footer in a 1340×2000 viewport. The responsive Playwright regression checks 650px and 2000px viewport heights and the mobile hidden-footer state.

## Designer follow-up — 2026-10-19 (main)

Landing navigation shares the hero text-column edge (11px inset, 870px maximum). From 768px the landing stepper and caption stay in one row with fluid text and compact number badges; the phone arrangement is retained. Prices uses object-cover with top alignment to fill the image frame without gray side gutters. Guide captions are 16px as explicitly requested (Figma node 805:8457 currently reports 18px). The authenticated sidebar uses the shared BrandLogo without a second outer ring, and its vector dashboard icon renders at the native 31×31 size. Runtime logo usage was checked; legacy logo references remain only in comments/assets.

Landing step numbers sit at RTL start (right of their labels). From 768px the steps use the same 11px inset, fluid photo-aware width and 870px cap as the hero copy/navigation; the first badge's right edge aligns with the heading and home icon. Responsive browser coverage checks these anchors from 768 through 2560px, including both sides of the 1200px breakpoint. Phone styles retain their existing arrangement.

Desktop landing information columns share the photos' proportional height (283:410). Their feature lists distribute the remaining height so the last row ends at the photo bottom. At narrow desktop/tablet widths the title gap and text sizes contract to avoid overflowing that height; the stacked phone presentation is unchanged. Browser geometry covers photo ratios, content bottoms and overlapping rows at 768–2560px.

Footer navigation uses existing public routes and canonical `/create?type=...` event values. The owner mapped conference, launch/promotion, team day and training links to business events; bachelor parties open the home event chooser (`/#event-types`). The combined bar/bat mitzvah link opens bar mitzvah with the existing type selector available to change it. Terms/privacy remains non-interactive text until its page is available.

Desktop contact follows node 808:9124: its form is 480×422px, with 20px name/email fields at offsets 104px and 174px, an 86px message area at 244px and a 42px button at 380px. Name/email text retains the same raised position as mobile to keep the Figma underline gap; all field rules use #D3D3D3.

The landing illustration now uses the shared HeroArtwork inline SVG with a 636×474 viewBox. Desktop and mobile scale the same composition. Only the gradient/photo group is clipped to the outer silhouette; the circular badge and logo are outside those clips. The source PNG contains its own white badge and obsolete logo. That baked-in badge is masked out of the photo before the new circle is drawn; the hand is restored through a separate small photo clip. The original hand cutout is retained in a local badge mask. The owner approved the result after manual visual comparison. TypeScript, targeted ESLint and 24 existing header/landing tests passed before committing.

Desktop public-page breadcrumbs now sit directly below the two-line tagline beside the logo in the 90px header band. The former 47px breadcrumb row is removed; the divider follows the header band. Landing navigation and mobile headers retain their existing layout.

### Mobile follow-up

The 768px desktop boundary is unchanged. Mobile references are 774:4331/4339/4341 (hero and stepper), 791:5230 (tools), 795:7089/805:7597 (prices), 805:8256 (tutorials), 808:8962 (contact), and 901:321120/321168 (authenticated chrome).

- Hero copy remains Heebo 15px/16px, weight 500. Stepper caption is 16px/500; tabs are 12px with only the active tab at 500. Cards begin 20px below the tabs.
- Tools use separate mobile Figma SVG assets inside 50px dashed badges; desktop assets remain unchanged. Prices uses a 200px mobile banner; the desktop photo retains its aspect ratio and top alignment. Plan headings align to RTL start on mobile.
- PublicPageShell reserves the bottom bar's 49px once. Page content adds 30px (tools), 20px (prices), or 27px (tutorials) before that bar. Tutorial captions are Assistant 14px on mobile and retain 16px on desktop. Contact fills the viewport minus 15px on each side; typed name/email remain visible.
- Authenticated mobile chrome uses the 44px shared logo, the Figma user avatar for the existing logout action, and a 16px/500 title centered between dividers. Bottom tabs use native 18px vector heights and 14px labels. More opens a Radix Dialog containing sidebar destinations omitted from the five-tab bar; Escape, outside click, and destination selection close it. The preview route also renders this mobile navigation without requiring a real account.
- Mobile correction: tools rings use the native 50px geometry (3px inside stroke, dash pattern 1/4); the 90px desktop ring is preserved. The bottom menu has no full-width top divider. The mobile light texture occupies 102px with its original 151.84% image height and fades to white at the header edge; desktop retains its continuing backdrop. Contact follows node 808:8991: 42px intro, 20px name/email rows, 86px message area, 40px button and 50px vertical gaps. The two inputs have room above their underline rather than overlapping it.
- Verification: six 1440px desktop screenshots compared with the pre-change state; public routes checked for horizontal overflow at 320, 360, 390, 430 and 767px. Authenticated chrome is verified through the preview and mocked logout tests, not a production session.

## Authenticated creation steps

Creation steps 3–4 now use AuthenticatedCreationShell, which composes the existing AuthenticatedShell with EventProgressSteps. Guest entry, package selection, sending and completion no longer mount PublicNav or the public bottom menu. The page title comes from the authenticated header; the progress row remains inside its single main landmark. The shared shell owns the sole toast viewport, so the guarded route-group layout does not add another one.

The editor's explicit Save still opens AuthModal for a signed-out visitor and resumes at `/create/guests` after login. Existing server session guards remain on every guest-creation route. The 768–899px progress row uses compact spacing/text to fit beside the 75px desktop sidebar; wider desktop and phone arrangements remain supported. `/app-shell-preview?creationStep=3` and `creationStep=4` expose this composed chrome for browser verification without a live account. Preview modes contain no event data or provider actions.

### Package selection (step four)

Package selection follows Figma 821:116711 (desktop) and 821:116905 (mobile). Prices and package selection share PricingPhoto, PricingPlansTable and PricingIncludedFeatures; only selection supplies action buttons. The two previous photo files are byte-identical, so both screens use /prices/prices-photo.png. Desktop selection uses 300×286px artwork with opposite 50px corners, 18px section headings, 50px package rows and 75px selection buttons. Mobile uses a full-width 200px banner, 14px headings/body and 57×20px buttons; the single-column features retain their reading order. The authenticated shell and fourth-step guard remain in place, even though the supplied Figma frame shows public chrome. Checkout service wiring and payment status handling are unchanged.

The shell supports a scoped contentClassName override so this screen reserves the bottom navigation once and leaves about 27px after the last feature. Other authenticated screens keep their previous padding. The existing app-shell-preview?creationStep=4 renders the presentational content without event data, checkout requests or provider calls. Verification covers canonical plan callbacks, insufficient-plan and starting/disabled states, mocked checkout failure/duplicate-start prevention, existing Prices/shell tests, and browser layouts at 360, 390, 768, 1024, 1280 and 1920px.

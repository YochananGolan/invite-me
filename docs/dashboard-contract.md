# Dashboard — 26 October 2026

Implemented from Figma file `cVa2UIEga92Q2Y3lV2oX8f`, desktop `854:8018`
and mobile `854:8537`. The previous dashboard was a temporary saved-drafts list.

## Display and data

- Countdown uses the event date/time in `Asia/Jerusalem`, through Day.js UTC and
  timezone plugins. The countdown stops at zero; archiving happens after the
  event's calendar day ends in Israel.
- Guest and table statistics reuse the transferred `buildGuestRsvpStats` helper:
  identity deduplication, response priority, approved adults/children, response
  buckets and approved guests grouped by table. Counts are not Figma fixtures.
- Table count comes from event details. Empty declared tables show zero; the
  desktop free-table checkbox filters tables with no confirmed occupants.
- Table number colors distinguish empty (red) and occupied (green). The data
  contract has no per-table capacity, so an orange partial-capacity state cannot
  be calculated honestly from the example 10-seat rows in Figma.
- Date, location, invite and logout icons are local exports from the exact Figma
  frames. Donut segments are generated from live statistics.
- No current event: show only the centered no-active-event message, as requested
  by the owner. No saved-drafts list or create-event link is rendered here.
- Dashboard header title and variant are selected from the route before data
  loading, so refresh does not briefly render the generic personal-area toolbar.
- The header guest button opens the three-method menu (`888:9120`); mobile has
  the 45px floating button and expanded menu (`890:10347`, `897:4718`). Selecting
  a method opens the same shared drawer and addition controller used by event
  creation. Saving a guest uses the current event ID, stays on the dashboard,
  and refreshes its statistics. The existing WhatsApp panel remains an integration
  placeholder; no provider calls were added.
- Mobile More follows `889:10032`: a 50px horizontal strip immediately above
  the bottom navigation, with past events, guides and help. It has no backdrop;
  Escape/outside interaction closes it, and the More tab is active while open.

## Lifecycle

The service uses existing owner-scoped repositories and RLS, with no new schema.
It follows legacy `_app.js` selection order (newest first): archive ended managed
events, select one upcoming current event, demote other active records to draft,
and promote the selected event if necessary. `active_event_id` is synchronized
without overwriting plan/add-on settings.

Creation checkpoints (`progress_step < 5` without active status, `wizard_draft`,
or the legacy draft placeholder type) are excluded from promotion and archiving.
This preserves the approved flow in which activation occurs after delivery.
Real send finalization demotes another active event before activating the new one.
Local mock completion is displayed using its browser receipt and never activates
that draft or writes a real active-event pointer.

Like legacy, reconciliation is a sequence of RLS-protected updates. It is not a
database uniqueness constraint or an atomic multi-tab transaction; adding that
guarantee would require a separate backend migration/RPC. Failed updates stop
the flow and surface an error rather than reporting success.

## Verification

Domain/service/component tests cover unfinished drafts, current-event selection,
Israel midnight, legacy dates, countdown, local mocks, failure during demotion,
deduplicated statistics and free-table filtering. Chromium visual checks use a
temporary synthetic preview, removed after checking; no real sends or payments.

References: [Day.js timezone](https://day.js.org/docs/en/timezone/timezone),
[React context](https://react.dev/reference/react/useContext),
[Next.js usePathname](https://nextjs.org/docs/app/api-reference/functions/use-pathname).

# M3: guests, import and public RSVP before Tranzila

## RSVP review, 2026-11-25

- Client visual follow-up: the invitation step omits repeated event text/date
  below a rendered invitation. Text details remain as a fallback if no image is
  available. Attendance choices share the image's intrinsic width and sit in
  two equal columns beneath it, with a 12 px horizontal gap.

- Follow-up: each allergy row describes a distinct group of people. Multiple
  allergies of one person belong in the same description; group counts remain
  additive. This was explicitly confirmed by the owner.
- Migration `20261125110817_guest_rsvp_allergy_details.sql` adds nullable
  `invited_guests.allergy_details` for restoring separate rows and quantities.
  Apply before deploying the new API. Existing combined notes are retained as
  one legacy group; their original row boundaries cannot be reconstructed.
- UI and API share validation for attendance, dietary groups, mandatory allergy
  descriptions and 2,000-character limits. The UI reports the specific cause.
  Legacy requests without structured rows remain supported and clear stale
  structured details; refusals clear both representations. Existing reports
  continue reading the combined allergy note and aggregate counts.

- Google Maps and Waze links remain in the code but are hidden on every public
  RSVP step. Calendar and response editing remain hidden on the saved step.
- One attendee is valid. Dietary categories are checked independently against
  the corresponding adult/child count because one person can have multiple
  requirements. Total attendance must still be between one and ten.
- Production logs for the reported wizard WhatsApp attempt showed Green API
  rejecting both recipients with HTTP 466 (Developer plan quota). The wizard
  reached the provider; its handled HTTP 200 result still advances to dashboard
  as previously approved. No messages were sent during this investigation.

## Owner-approved presentation fixes, 2026-11-24

- All guest categories allow selection and resending. Unknown initial channels
  are selected explicitly; existing channels, balances and uncertain-send locks
  remain authoritative.
- Table numbers must exist in the event. A table holds at most 10 people;
  unanswered invitations reserve one seat, rejected invitations none, and RSVP
  adults plus children determine confirmed occupancy. The DB trigger serializes
  changes using the event row, covering manual entry, Excel, WhatsApp and public
  RSVP. Existing excess occupancy can decrease; unrelated edits stay possible.
- Excel/CSV must match the downloaded template: one sheet, exactly three columns
  with the exact Hebrew headings and order. Modified schemas reject the file
  before writes. Valid individual rows are still imported immediately; invalid,
  duplicate, out-of-range and over-capacity rows are skipped. Archive export uses
  the same workbook builder and headings, retaining phone strings.
- Past events now load the signed-in owner's inactive records under existing RLS.
  Clicking a card opens the guest table without actions and exports the exact
  import format. Three synthetic archived events were added to the requested
  development account, with 8, 13 and 21 guests. No active event was replaced.
- Public and cabinet guides share four temporary YouTube videos. Clicking mounts
  an autoplay iframe in the shared dialog; closing unmounts the player. The list
  is in `components/marketing/tutorial-videos.ts`. The public video dialog and
  playback were visually verified in the browser without sending messages.
- Contact success uses the existing success artwork for three seconds, then
  returns to the form. Recipient selection remains legacy: CONTACT_TO or the
  previous fallback recipient. SMTP settings are absent locally, in the legacy
  environment and in Vercel; real delivery remains blocked pending those values.
- Cabinet loading placeholders use the shared large red PageLoader.
- Follow-up visual review uses Figma 898:52481 for past-event cards (23 px column
  gap, 20 px row gap, aligned to the start) and 899:319788 for the cabinet video
  cards (the white bottom gradient is intentional). Dynamic video thumbnails
  fill their frame without the previous static-image crop offsets. Archive file
  names contain the event type and date, without UUIDs. The resend channel chooser
  uses the existing shared Radix Select, including its options panel.
- Tranzila terminal credentials were missing on Production and were copied from
  local configuration with explicit approval. Three Green API credentials were
  also synchronized with explicit approval. A new deployment must pick them up.
  Read-only checks confirmed local Green API authorization, incoming webhooks
  enabled and the public webhook URL configured. No provider send/payment ran.
- Initial WhatsApp sending used the API client's 15-second default timeout,
  shorter than even the built-in inter-recipient pauses for 34 guests. Its client
  timeout and both server aliases now allow 300 seconds; no automatic retry or
  new queue is introduced. SMS batching/progress remains reverted as requested.
- Phone-based WhatsApp import without CONNECT is deferred by the owner for a
  separate discussion. The existing connection flow remains.

Migration `20261124205048_presentation_reliability.sql` is applied to meet-m-dev;
catalog reads verified the trigger and service-only resend RPC grants. Type/lint
checks are separate from tests. Tests and real outbound operations require the
owner's instruction. Sources: [YouTube iframe parameters](https://developers.google.com/youtube/player_parameters),
[PostgreSQL row locks](https://www.postgresql.org/docs/current/explicit-locking.html).

The historical sections below describe previous deliveries and their checks.

Verification of this delivery: `npm run typecheck`, ESLint on changed code and
`node node_modules/next/dist/bin/next build --webpack` passed. The default local
Turbopack build stalled during compilation and was interrupted; it is not claimed
as passing. No automated tests, email, SMS, WhatsApp sends or payments were run.
Protected cabinet flows and real provider acceptance still need manual checking
after deployment. Changes remain uncommitted until the owner requests a commit.

Implementation covers the code portions of issues #21, #22, #23 and #28. Provider
messaging, Tranzila, deployment and live database changes are outside this change.
No SMS or WhatsApp sends are used for validation.

## Organizer flow

- `/guests` keeps the existing report filters and Hebrew/Latin/phone search.
  It initially renders 100 matches; the explicit show-more action renders the next 100. Filtering and selection still operate on the complete loaded event list.
- Clicking a guest's name opens the existing three-field drawer in edit mode.
  Name, phone and table change on the same guest ID; RSVP counts, preferences,
  channel and invitation links are preserved. Repository/RLS remains the data
  boundary; a guest outside the selected event cannot be edited by this service.
- Manual add/edit and import recognize local Israeli phone numbers and `+972`
  equivalents. Existing-phone duplicates are rejected in the selected event.
  This is an application check, not an atomic database unique constraint:
  concurrent independent sessions can still race. No schema migration is added.

## File import

- XLS/XLSX and UTF-8 CSV, maximum 2 MiB and 5,000 data rows, first sheet only.
- Downloadable template order remains A = full name, B = table, C = phone.
  A Hebrew or English name/table/phone header is required; files without a header
  are rejected instead of silently losing the first guest.
- Owner decision, 2026-11-22: selecting a file immediately validates and saves
  valid unique rows. Invalid rows and duplicates are skipped. No confirmation,
  editable preview, row table or save button appears in the drawer.
- The drawer closes after a completed import and the existing guest list updates.
  Importing does not send invitations or advance to payment automatically.
- Existing guests are re-read before saving. Each valid unique row is written once.
  A lost/ambiguous write stops the batch and blocks automatic retry; no uncertain
  write is silently retried. API/file-read failures use the existing error state.
- Upload drawer matches Figma 821:115249: native XLS artwork, download/upload
  links and Close, centered as a group with the 130px gap. Header stays at the top.
  The unsupported editable-preview UI and controller actions were removed.

## Public RSVP

Approved source file `2iraLxoefKdiz7UcDpbMFQ`, mobile nodes:

- `901:321223`: invitation/attendance choice.
- `949:5160`: headcount, special meals and allergies.
- `901:321268`: saved response/table.

The same narrow responsive flow is used on desktop; a distinct desktop frame was
not supplied. Browser/system chrome from Figma is not rendered as application UI.
Static artwork is downloaded into `public/rsvp`, with no temporary Figma URLs.

`/[eventId]/[guestId]` is public and imports neither organizer authentication UI
nor the invitation editor engine. It loads `guestService`, prefers a valid
`invitationPreview` when supplied and otherwise uses `invitationUrl`.
The current persistence contract already uploads new JPEG previews to `invites`
and stores them in the legacy `invitation_path`, so this path handles new and old
saved invitations without an additional column or migration.

RSVP GET projects explicit guest-facing columns and allowlists event details.
It excludes the invitation document, organizer identity, payment state and group
metadata. Responses have `Cache-Control: private, no-store, max-age=0`.
POST remains scoped by both event and guest ID. Counts must be integers 0–99;
approved responses require at least one attendee and special-meal totals within
the corresponding adult/child headcount. Refusal clears counts and preferences.
Allergy notes have a 2,000-character server limit.

Client-approved Event details 4 (Figma `949:5160`, file
`JXPHlzt0Nx7Q6sXaN8KQlU`) adds an optional general guest comment below allergies.
It uses `notes` independently of `allergy_note`, with a 2,000-character limit in
the input, public POST validation and database CHECK. GET returns the stored
comment for editing. POST trims supplied strings; an empty string clears the
comment, while omitting the field preserves it (including older refusal flows).
Refusal still clears dietary counts/preferences, but does not clear a general
comment. No comment is used as HTML. The owner's existing notes popup displays
both sections and is available when either has text; general comments do not
make a guest appear in the allergy report.

**Before running/deploying this code**, apply
`supabase/migrations/20261117111706_guest_rsvp_notes.sql`: the new nullable text
column is included in both owner and public SELECTs. The migration was applied
to meet-m-dev on 2026-11-17 with the owner's explicit release approval; the nullable
text column, 2000-character CHECK and enabled RLS were confirmed from metadata.
Existing allergy comments and grants are preserved. Existing
contract-test column expectations were updated without running tests. New local
SVGs are the exact Figma underlines (280×1 and 30×1); the shared TextField is
reused. The add-field action remains the existing allergy-row action. Browser
visual verification and live persistence acceptance have not been performed.

Local checks for this notes change passed: `npm run typecheck`, ESLint on the
changed JS/TS/TSX files, and `node node_modules/next/dist/bin/next build --webpack`.
No tests, sends, payments, deployment, push or remote schema changes were run.

Maps/Waze use the actual event venue/address. Google Calendar uses the event's
wall-clock date/time in `Asia/Jerusalem`, with the legacy evening-time default
when no time is provided and a three-hour calendar duration. Actions with missing
required data are omitted. Missing/unavailable links and network/save errors have
explicit UI states; failed saves retain the current form. There is no new
server-side link-expiration policy or separate confirmation notification.

## Verification and manual acceptance

- Vitest covers guest changes, import parsing/dedupe/partial writes, public-field
  projection, API input validation and RSVP UI with mocked services/PostgREST.
- `node node_modules/@playwright/test/cli.js test -c playwright.rsvp.config.ts`
  targets an existing local server on port 3000. It intercepts RSVP GET/POST,
  blocks all other API/external requests and checks mobile/desktop failure/retry,
  confirmation, venue links and horizontal overflow. No real records are written.
- Production webpack build is the available local build check; Turbopack stalled
  in this Windows environment. TypeScript and ESLint are separate checks.
- Live two-user CRUD, real import against the chosen test database, actual saved
  invitation links and provider sends remain manual acceptance. Do not close
  acceptance issues based solely on these mocked checks.

### Recorded checks

- `node node_modules/typescript/bin/tsc --noEmit` — passed.
- `node node_modules/eslint/bin/eslint.js .` — passed.
- `node node_modules/next/dist/bin/next build --webpack` — passed outside the
  filesystem sandbox after the first attempt hit EPERM creating a build directory.
- `node node_modules/vitest/vitest.mjs run src/domain/guest-rsvp.test.ts src/lib/__tests__/guest-rsvp-handler.test.ts src/lib/fetchGuestRsvp.test.ts src/services/guests src/components/guests --maxWorkers=2 --testTimeout=15000`
  — 12 files, 65 tests passed. The additional unknown-import close/reopen guard
  was then checked with the import-preview component suite (2 tests passed).
- `node node_modules/@playwright/test/cli.js test -c playwright.rsvp.config.ts`
  — 2 tests passed (360 px and 1440 px), with screenshots in `test-results/rsvp`.
- `node node_modules/vitest/vitest.mjs run --coverage --maxWorkers=2 --testTimeout=15000`
  — 561 passed, 2 skipped, 1 failed in the unchanged
  `src/components/editor/editor-textbox.test.ts` curved-RTL-glyph test. The full
  coverage gate is therefore not green. Coverage thresholds were not changed.

## First invitation request completion — owner decision, 2026-11-20

The owner explicitly approved completing the creation wizard after a handled
HTTP-success response from either messaging API, including partial delivery or
zero messages accepted. The send page saves the existing finalization checkpoint
and goes directly to /dashboard; it does not show the all-sent success screen.
Recipient channels, counters and delivery results are not rewritten to success.

Network errors, non-2xx responses and malformed responses retain the current page
with an error. Previously accepted recipients are reloaded to avoid resending
them on retry. For the existing per-recipient SMS requests, an API failure stops
the loop and retains the page; per-recipient failures inside valid 200 responses
do not stop completion. If saving the finalization checkpoint fails, the page
remains with the existing completion-retry action, without resending messages.

This is the owner's chosen navigation policy; it does not assert actual provider
delivery. No provider calls, database writes, tests or deployment were performed
for implementation verification.

## Guest creation mobile follow-up — 2026-11-20

Compared empty-state controls with Figma 821:110747 and desktop 821:113766:
text and icon blue already matches #006EA4, with no disabled opacity on these
controls. Keep that approved color. The empty mobile state now uses the three
native 36.2143px Figma exports rather than shrinking the 48px desktop SVGs;
desktop exports remain at their native size. Floating-menu icons are unchanged.

For mobile rows (821:113974), retain 92px phone, 60px table and 18px delete slots
with 15.333px gaps; only the name slot shrinks on narrow screens. At a 360px
viewport with 15px page gutters this leaves the Figma 114px name slot. Telephone
values render as isolated LTR blocks and do not flow into the table number.
Keep 14px labels, 16px values, 4px inner gaps and 10px vertical padding. Mobile
row separators now use the specified #E0E0E0 rather than #D3D3D3.

No automated tests, real sends or deployment were run. Browser visual acceptance
has not been performed for this follow-up.

## Dashboard mobile and public guest links — 2026-11-20

Owner requested the mobile dashboard from Figma 890:10347, including the
897:4715 floating add control. Chart titles now use the exact two-line mobile
strings, 16px/16px medium text and a shared 32px text slot so the 30px underlines
and chart tops align at 320px and 360px widths. Donut thickness follows the
approved inner-radius ratio 0.7193027735. Countdown/event spacing, legend labels,
legend number alignment and pending legend color follow the mobile design;
statistics still use the same live data. Desktop title strings remain unchanged.

The floating dashboard plus now reuses creation-add.png. Figma readback confirmed
897:4715 and 821:114081 have identical 45px frames, 2px inside white strokes,
13.263px white plus marks, blue fills and shadow settings. The existing 3x native
export renders at 53px including its shadow. The More popup's full-width red
border was removed; the selected tab keeps its short active indicator.

The completion retry action is shown only for a failed checkpoint save or when
resuming an already-sent unfinished step, not while the normal redirect is pending.

Guest URLs now use NEXT_PUBLIC_INVITATION_BASE_URL, falling back only to a valid
public NEXT_PUBLIC_APP_URL. Missing/local-only configuration fails instead of
silently sending a hardcoded legacy-domain link. Local ignored .env.local sets
NEXT_PUBLIC_INVITATION_BASE_URL=https://meet-m.vercel.app while keeping the app
origin localhost for sign-in. WhatsApp invitations, resends and reminders use the
same helper; the wizard's SMS message now does too. Set this public variable in
Vercel before deploying these changes, and set it to the client's domain at handover.
No already-sent messages are changed or resent by this configuration update.

No automated tests or provider sends were run. Browser visual acceptance remains
with the owner; this update does not claim a browser screenshot comparison.

### Expanded More menu and chart counters — reference clarification

Figma 889:10032 explicitly shows one full-width red separator between the 50px
More popup and the bottom navigation. Restore that separator and suppress short
active-tab indicators only while the popup is open. Closing it restores the
normal active-tab indicator.

Counter reference 854:8537 uses top-aligned columns, a 28px number line, a 2px
number-to-label gap, 18px light numbers and 12px regular labels. Mobile legend
columns now align at flex-start instead of stretching to the tallest caption;
column-reverse no longer pushes numbers down when another caption wraps. Desktop
legend stretching and label/number order remain unchanged. This reference's
pending counter bar is orange #CC4D00, replacing the gray variant from the earlier
mobile reference. Counter values and RSVP calculations are unchanged.

No tests, provider sends, commits or push were performed for this clarification.

### Table count reduction — 2026-11-24

Event details may increase the configured table count. Reducing it is rejected with TABLES_OCCUPIED when any guest remains assigned to a removed table (including pending/declined rows). Move those guests first; no guests or assignments are deleted implicitly. An invoker trigger enforces the rule for all writes, sharing the parent-event lock used by capacity validation. Dashboard retains legacy out-of-range assignments visibly until corrected. Empty configured tables disappear when the reduced count is saved.

Dashboard table summary follows Figma 854:8152: 34px pills, 20px column spacing, 27px row spacing, row separators, green full tables / orange partial tables / red empty tables. Shared notifications are placed at the upper right, outside the lower page actions.

### Guest deletion confirmation — 2026-11-25

All editable guest tables, including the creation stepper and desktop/mobile report
views, require confirmation before deleting a guest. Figma file
`mmfOhWrnDajCuR8SazRvuY`, node `1985:25372` (confirmation `1985:27180`), defines
the centered white strip with the guest name and No/Yes actions. No and Escape
cancel without a request; initial keyboard focus is on No. While deletion is
pending, duplicate submission and dismissal are blocked. Failures retain the
guest and keep the confirmation open for retry. Successful deletion updates both
layouts and clears the deleted guest from any selection. Archived event lists
remain read-only.

### Client presentation feedback — 2026-11-26

Deletion now asks «האם אתם בטוחים שברצונכם למחוק את». Guest drawers use
Heebo Medium 24px on desktop and 16px on mobile, following Figma
`mmfOhWrnDajCuR8SazRvuY` nodes `904:89701` and `894:15541`; the mobile
reference's obsolete title text is not copied. Header actions stay in a single
row with trimmed text metrics. Dashboard and past-event content share the
header/divider inline gutters (32px at tablet widths, 40px from 1100px).

Dashboard desktop geometry follows `XZHvMXDSE5yOQjF5q4Wkyw`, node `854:8018`:
400px cards, chart/legend content starting at 109px and ending 30px above the
card edge, 16px legend labels, 38px light values, and 7px rounded bars. The
countdown shares the chart content's top edge; date and venue start at 244px
and 314px. Mobile legend bars also have symmetric rounded ends. Public and
cabinet contact forms reuse TextField and retain visible labels after typing.

The original past-events Figma link could not be read with current access; the
same node in the accessible copy shows guest reports. Past-events changes are
limited to the explicitly requested shared alignment and preserve card spacing.
Contact label tests were added and existing form assertions updated. Automated
tests were not run; local browser comparison was unavailable because localhost
returned ERR_CONNECTION_REFUSED.

### Optional seating assignments — approved 2026-11-28

Event creation and saved Event details no longer expose or require a table count.
Stored legacy counts are retained when saving details or resuming a draft. New
event records do not introduce a count. Manual guest creation/editing shows only
name and phone: new guests have `table_number = NULL`, and identity edits leave
existing assignments intact, including legacy values.

The XLS/XLSX/CSV header remains A=name, B=table, C=phone. A blank table cell is
valid and persists as NULL; a supplied table must be a positive integer of up to
six digits. No import path compares it against an event count. WhatsApp still
requires selecting a table before contacts and preserves its existing flow;
only the dependency on the event's table count is removed.

Assigned tables retain the ten-person capacity limit and transaction locking.
Unassigned guests do not share an artificial table/capacity bucket. The RSVP
limit remains ten people per invitation independently of seating. Dashboard
no longer synthesizes empty tables 1..N; all other table display/filter behavior
is retained. Guest columns, sorting, reports, archived exports and conditional
RSVP table display remain; blank table cells display the existing dash. New
generated invitation text omits table count; saved invitation documents are not
rewritten.

Migration `20261128201046_optional_table_assignments.sql` removes the legacy
event-count trigger and updates guest capacity and WhatsApp import functions.
Applied to meet-m-dev and verified by reading the resulting function/trigger
definitions. Unit/component and rollback-only SQL tests were updated; none were
executed for this change, per the owner's standing instruction.

# Personal invitation and editor image uploads

## Scope and limits

- The custom-template card accepts a finished raster invitation as a background.
  It opens the existing event-details dialog and **skips the editor** after Submit.
  Submit prepares the image-only document and JPEG preview locally. Signed-out
  users see the existing auth modal (same-tab OAuth/OTP destination `/create/guests`);
  signed-in users continue directly to that protected page. Its existing save
  service uploads the private source and public preview, then saves the draft event
  before guest actions become available. No form text is painted over the design.
  Catalog templates still open the editor normally.
- The image tab contains the user's own uploads, an empty state and a two-column
  gallery. It supports up to 10 library images and 10 placed image objects.
  A custom invitation background is separate from that limit.
- Image-tab empty state follows Figma `ToeAB6pz7OLZ12EwUmJ13J` desktop
  `906:409145` and mobile `906:429777` (panel `906:450289`). It contains only
  the 170×39px add-image action and its exported plus icon, positioned relative
  to the whole panel. The mobile action retains the design's 17px left offset.
  No empty-state explanation or image counter is shown. At ten images the
  upload action and file input are disabled; removing one enables them again.
- Populated panels follow nodes `906:450705` and `906:450745`: the white
  oval upload action floats above the gallery, 22px from the desktop panel bottom
  and 28px on mobile. The first row starts 20px below the header divider.
  Delete controls appear on desktop hover or keyboard focus and stay visible on
  mobile. A stable scrollbar gutter prevents scrollbar-driven grid resizing.
- Supported inputs: JPEG, PNG and static WebP, nonempty, at most 5 MiB each.
  Extension, declared MIME, signature, header dimensions and browser decoding are
  checked. Input dimensions must be 32–8192 pixels per edge and at most 24 MP.
  SVG, GIF, animated WebP, PDF, HEIC and layered editor formats are not supported.
- Browser re-encoding strips metadata. Longest edges are reduced to at most
  2560 pixels for backgrounds and 1600 for image objects. PNG/WebP transparency
  is retained. The final invitation has a white page background.
- The uploaded background is contained and centered without cropping or distortion
  on the existing 1064×1479 document. Portrait/landscape page resizing is not added.

## Persistence and privacy

Before authentication, normalized files are stored in IndexedDB and only their
IDs/metadata are kept in sessionStorage. This survives refresh and same-tab OAuth.
Save remains explicit (editor Save or finished-invitation form Submit). Selecting a new event or confirming editor exit clears
the current media library and its local binary cache. Logout clears local
creation checkpoints; server drafts remain available through the dashboard.

Fabric objects serialize stable `assetId` and `asset:<id>` references. Source files
use the private `invitation-media` bucket, immutable owner-prefixed paths and
short-lived signed reads. Signed URLs and image bytes are not stored in event JSON.
Deleted images remain available for Undo during the current editor session; only
the active gallery and sources referenced by placed objects/background are saved.
Sources restored by Undo may be retained outside the visible library.

Explicit Save also renders a flattened 1064-pixel-wide JPEG preview independently
of pan/zoom and without selection controls. It is stored in the existing public
`invites` bucket and referenced by `events.invitation_path`, matching the existing
RSVP backend contract. Only the rendered invitation is public; editor sources stay
private. Uploads complete before event data switches to the new document/preview.
Failed uploads do not replace the previous event checkpoint. Unreferenced cloud
files after failed database writes need future reference-aware cleanup; no blanket
deletion of existing invitation files is introduced.

## Required Storage setup

Apply `supabase/migrations/20261025000000_invitation_media.sql` to the intended
development Supabase project first. It creates a private bucket, a 5 MiB file
limit, allowed MIME types and authenticated owner-folder read/insert/delete
policies. Existing `invites` upload policies and bucket must also be available.
No service-role credentials belong in the browser.

Applied via Supabase MCP to `meet-m-dev` (`ngsrgiguwadwsbfsjrdf`) on
2026-10-25, remote migration `20261025214331_invitation_media`. Bucket settings,
Storage RLS and the three owner-folder policies were verified by SQL. Live
two-account RLS checks and cloud save/reopen checks remain an integration gate. Frontend
validation does not replace bucket restrictions or prove deployed RLS behavior.

## References and design

- Client responses: Google Doc `1m0k3Mbnje7zmCXvCRdN3vx39Qt3kODKwnnoGtMIGbTI`.
- Image panel: Figma `cVa2UIEga92Q2Y3lV2oX8f`, node `906:450705`; user-supplied
  images replace the illustrative catalog. The alternate file linked in the
  answers was inaccessible; the same node is available in the working design.
- Fabric 6.9.1 installed declarations/source: `FabricImage.fromURL` and
  `StaticCanvas.toCanvasElement`; https://fabricjs.com/api/classes/fabricimage/.
- https://supabase.com/docs/guides/storage/uploads/standard-uploads
- https://supabase.com/docs/guides/storage/security/access-control

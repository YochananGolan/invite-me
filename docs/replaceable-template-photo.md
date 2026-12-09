# Replaceable wedding photo

Implemented on `main` at the user's request. Figma: file `H8TgKM7iSontk5ON9dVL3k`, frame `1510:30` (1754×2480), photo `1510:63`, text group `1525:224`.

## Behaviour

- Wedding selection includes `figma-1510-30-v1`.
- Clicking the compact highlighted area on desktop/mobile opens the existing Radix dialog shell; the rest of the photo layer does not open it or show the highlight. Choose JPG/PNG/WebP, then adjust zoom and horizontal/vertical crop. Each opening resets the controls to zoom 1 and centred position. Apply replaces only the photo; Cancel leaves the canvas and saved settings unchanged.
- Hovering the replaceable photo shows a compact dashed blue boundary, a light tint and a replacement hint, centred on the photo layer (50% of its width and 65% of its height). This DOM overlay is excluded from canvas exports and saved documents. A drag of 8 CSS pixels or more, Space-pan and multi-touch gestures do not open the replacement dialog. At zoom above 100%, dragging the photo area pans the view, just like dragging an empty area; the template's photo frame stays fixed.
- Template frame/decorations retain their original geometry and remain above the photo. Text remains editable. Template-owned artwork is replaced on a template switch, while user-added objects survive.
- Existing file validation is reused: 5 MiB, minimum 32×32, maximum 8192 per edge and 24 MP, MIME/signature matching and browser re-encoding. A replacement is not added to the general image gallery. The canvas still enforces the 10-image object limit.

## Assets and rendering

`public/templates/wedding-photo/` contains version-controlled artwork composed from the exact downloaded Figma assets: background, foreground, example photo and gallery preview. No new Storage bucket, database schema or production configuration was created. Existing catalog templates continue to use their existing bucket URLs.

Original source layer coordinates and text styles are recorded in `src/domain/wedding-photo-template.json`. Photo sits at −16,0 and measures 1791×1464. Foreground includes the original arch, flowers and divider; none is redrawn. Canvas2D compositing was used for the artwork, preserving Figma's multiply/alpha behaviour. The gallery preview is an export of the editor, not the reference screenshot. Playfair Display and Poppins are bundled with their OFL licences alongside existing Gveret Levin.

For replacements, cover-crop preserves aspect ratio; offsets −1…1 allow movement by at least half the frame in either direction, including when the image fits the frame exactly, zoom 0.1…3. The original example's alpha silhouette is combined with a 16% elliptical edge fade using `destination-in`. Only the mask's alpha is used: the example people's RGB pixels are never mixed into the uploaded photo. This does not remove the uploaded photograph's background.

## Persistence

The ordinary Fabric image object additionally saves `photoSlotId`, `photoCrop` and `assetId`. Its stored `src` is an `asset:` reference; default photo and foreground paths are normalised to application-relative paths, avoiding localhost URLs in server documents.

The existing media persistence uploads the browser-reencoded original to private `invitation-media`. The existing explicit Save stores the document in `event_details.invitation_document` and the flattened JPEG in `invites` / `invitation_path`. Cropped pixels are regenerated from the original and fresh signed URL on restore/Undo/Redo. Original photo assets remain available locally for Undo; only current/referenced assets enter the saved document. Invalid crop settings and unknown template photo slots are rejected when reading a checkpoint.

## Verification

- `node node_modules/vitest/vitest.mjs run src/domain/invitation-photo.test.ts src/domain/invitation-templates.test.ts src/services/invitation-document/invitation-media-service.test.ts src/services/invitation-document/invitation-document-session.test.ts src/components/editor/invitation-editor-page.test.tsx` — 30 tests passed.
- Chromium smoke at 1440×970 and 360×800: original template, upload, crop, Apply, Undo/Redo, explicit Save, JPEG export and reload. Synthetic upload; Supabase intercepted; no real sends, payments or database writes.
- `node node_modules/typescript/bin/tsc --noEmit`, `node node_modules/eslint/bin/eslint.js .` and `node node_modules/next/dist/bin/next build` passed.

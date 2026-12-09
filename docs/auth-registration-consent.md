# Registration consent

Implemented in the registration tab only. The checkbox starts unchecked; phone Continue and Google registration are disabled until it is checked. Submit handlers also reject an unchecked registration. Unchecking blocks both paths again. Switching tabs or closing through the modal clears consent; sign-in does not require this checkbox.

The underlined text opens a separate scrollable Radix dialog. Opening, reading, closing, or pressing Escape does not accept the terms. Closing restores focus to the document link and preserves the phone field.

## Design and text source

- Figma file `ToeAB6pz7OLZ12EwUmJ13J`.
- Registration: `817:110052`; consent row: `1435:6051`.
- Popup placement: `1435:6055`; authoritative full content: `1435:6222`.
- `src/i18n/terms-he.json` contains the exact text extracted from every text node in the content frame, with source node IDs. Preserve spelling, punctuation and wording, including the future-tense statements in the supplied document.
- The close and divider SVGs are downloaded design assets under `public/auth/`.

This change is a client registration gate. It does not add a database consent audit or change the authentication provider contract.

The public footer terms item opens this same document through `TermsDialogLink`; closing returns keyboard focus to the footer button. There is one shared content source for both entry points.

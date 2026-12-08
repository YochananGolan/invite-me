# Cabinet details, archive, tutorials and help

Figma file `H8TgKM7iSontk5ON9dVL3k`, verified 2026-11-03:

| Page          | Desktop      | Mobile       | Result                                                                             |
| ------------- | ------------ | ------------ | ---------------------------------------------------------------------------------- |
| Event details | `898:9717`   | `904:90298`  | Existing implementation verified; shared fields and explicit backend Save retained |
| Past events   | `898:52481`  | `898:319325` | Existing eight-card UI verified; no backend added                                  |
| Tutorials     | `899:319788` | `901:320579` | New protected `/tutorials`; sidebar and mobile More link updated                   |
| Help          | `901:320956` | `901:321120` | Replaces `/help` placeholder with shared contact form                              |

## Reuse and navigation

The public `/guides` route keeps its public shell, footer and six-card layout. Shared `TutorialCard` supplies the existing exact thumbnail and play SVG to both public and cabinet variants. SHA256 checks confirmed that both assets match the supplied Figma file. The cabinet variant places the caption inside the gradient and uses sixteen example cards, four columns at the supplied desktop width and one on mobile. Existing responsive app shell supplies the logo, quota/actions, sidebar and mobile navigation. OS status/navigation bars shown in Figma are not recreated.

`ContactForm` is extracted from the public contact page. Public contact retains its layout; the cabinet variant applies the supplied font sizes, semibold intro, spacing and confirmation label. Assistant600 is loaded alongside existing 400/500. Both forms use the existing `/api/contact` contract `{name,email,message}` through `contact-service` and the shared API client. Required fields, email input validation, duplicate-submit protection, success/error notifications and clearing after success are shared. Mutations are not automatically retried. No SMTP/provider configuration or backend route was changed.

Support pages use the existing current-event service for the remaining-message count and existing guest-add drawer for the header action. Past-events content still makes no backend requests. Video URLs are not present in the project or supplied design: cards reuse the existing public placeholders; playback awaits actual video sources.

## Verification

- Targeted Vitest: contact/public guides, shared contact form, cabinet pages, mobile navigation, event-details UI and service —36 tests passed.
- Chromium at 1920×970 and 360×743: all four pages, card widths, RTL/no horizontal overflow, mobile Cancel restoring event values, mocked contact payload and success reset; no page errors. Archive asserted zero Supabase requests.
- No real emails, messaging, payments or user data writes were used as validation.

# Creation draft lifecycle

- Opening `/create` starts a new creation flow: clear the tab-local event details,
  invitation document and created-event ID. Existing events in Supabase are untouched.
- Selecting a template always creates empty event details, including when the type
  and template match a previous checkpoint.
- While the editor is open, refresh, tab close and document navigation request the
  browser's standard `beforeunload` confirmation. Cancelling leaves checkpoints intact.
  The browser controls the wording and may suppress the dialog, particularly on mobile.
- Confirmed editor Back clears local checkpoints. Successful Save and continuation
  allow navigation to guests. Refreshing the editor itself can still restore the last
  explicit checkpoint; it does not autosave canvas edits.
- Client-side route changes do not fire `beforeunload`; the editor Back button uses
  its existing confirmation dialog.

Reference: https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeunload_event

Verification: TypeScript and targeted ESLint passed; 8 tests across the draft hook,
template selection and editor page passed. Native browser dialog display requires
manual verification after user interaction.

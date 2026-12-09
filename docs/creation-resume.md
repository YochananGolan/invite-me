# Authenticated creation and draft continuation

Creation steps 3 and 4 and the success screen use a dedicated creation shell.
Authentication remains enforced by the existing `(guest-creation)` server layout;
there is no cabinet sidebar or cabinet bottom navigation. Logout uses the shared
auth authority. The success screen offers an explicit link to `/dashboard`, where
the existing cabinet navigation is rendered.

After explicit editor Save and authentication, the invitation and event details
are persisted in the owned event at `progress_step: 3`. Guests are saved separately
against that event ID. Proceeding to packages first persists `progress_step: 4`,
merging existing event details and preserving the invitation document. Failure to
save the checkpoint keeps the user on the guest screen.

After logout and a fresh login, the dashboard lists owned Draft events at steps 3
and 4 using the existing repository/RLS boundary. Resume links include the event
ID and do not depend on browser session storage. Step 4 opens packages; the existing
payment-status check routes paid events to sending. Starting a new event still
clears local checkpoints and does not delete server drafts.

An inaccessible stored event ID must not silently create another event. Saves
verify the expected owner and Draft status and deduplicate pending operations per
account. Account changes reload the dashboard list. RLS remains the enforcement
boundary; these checks do not replace it.

For real sends, if all loaded guests already carry SMS or WhatsApp delivery
markers, the send screen exposes finalization without resending. Local provider
mocks retain their existing browser-only completion state and do not activate
real database events. Mock completion cannot be resumed on another device.

No schema, provider, RLS or deployment configuration is changed. Automated tests
use fake repositories/providers. A live logout/login check with an owned test
event remains necessary to validate the configured Supabase environment.

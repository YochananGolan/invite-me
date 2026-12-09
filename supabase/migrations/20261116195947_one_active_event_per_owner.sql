-- Owner-specific invariant; drafts and archived events remain unrestricted.
-- Fail on pre-existing duplicates instead of silently changing event statuses.
create unique index events_one_active_per_owner
on public.events (user_id)
where status = 'active' and user_id is not null;

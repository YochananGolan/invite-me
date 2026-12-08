-- Retain individual allergy groups; legacy note and counters stay compatible.
alter table public.invited_guests
  add column if not exists allergy_details jsonb;

alter table public.invited_guests
  add constraint invited_guests_allergy_details_array
  check (case
    when allergy_details is null then true
    when jsonb_typeof(allergy_details) = 'array' then jsonb_array_length(allergy_details) <= 10
    else false
  end);

comment on column public.invited_guests.allergy_details is
  'RSVP allergy groups ({id,note,adults,children}); null for legacy combined notes. Each row represents a distinct group of people.';

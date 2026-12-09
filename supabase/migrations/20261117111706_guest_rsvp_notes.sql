-- Guest comments are independent of dietary restrictions and allergy descriptions.
alter table public.invited_guests
  add column notes text
  constraint invited_guests_notes_length check (char_length(notes) <= 2000);

-- Contact form messages
-- Run once in the Supabase SQL Editor.
--
-- Visitors (anon key) may only INSERT. Nobody can read, update or delete
-- through the public API; you read the messages in the Supabase dashboard
-- (Table Editor -> contact_messages), which uses the service role.

create table if not exists public.contact_messages (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  name        text not null check (char_length(name) between 1 and 100),
  email       text check (
                email is null or (
                  char_length(email) between 3 and 200
                  and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
                )
              ),
  subject     text check (subject is null or char_length(subject) <= 150),
  message     text not null check (char_length(message) between 1 and 5000),
  is_read     boolean not null default false
);

create index if not exists contact_messages_created_at_idx
  on public.contact_messages (created_at desc);

alter table public.contact_messages enable row level security;

drop policy if exists "Anyone can send a contact message" on public.contact_messages;
create policy "Anyone can send a contact message"
  on public.contact_messages
  for insert
  to anon, authenticated
  with check (is_read = false);

grant insert on public.contact_messages to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Already created the table earlier? Run only this part instead
-- (makes email optional and drops the 10-character message minimum):
--
-- alter table public.contact_messages alter column email drop not null;
-- alter table public.contact_messages drop constraint if exists contact_messages_email_check;
-- alter table public.contact_messages add constraint contact_messages_email_check check (
--   email is null or (
--     char_length(email) between 3 and 200
--     and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
--   )
-- );
-- alter table public.contact_messages drop constraint if exists contact_messages_message_check;
-- alter table public.contact_messages add constraint contact_messages_message_check
--   check (char_length(message) between 1 and 5000);

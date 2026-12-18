-- Until now every policy let in any logged-in user. Only the shared lock account ever logs in, because
-- sign-up is switched off — but that is a project setting, not part of the schema. If sign-up or
-- anonymous log-in were ever turned back on, a stranger's fresh account would have read everything.
-- Now each policy also checks that the session belongs to the shared account
-- (LOCK_EMAIL in src/lib/auth.ts and scripts/supabase-admin-constants.mjs).

drop policy "couple can do everything" on public.items;
drop policy "couple can do everything" on public.settings;
drop policy "couple can do everything" on public.push_subscriptions;
drop policy "couple can read" on public.private_content;
drop policy "couple can use uploads" on storage.objects;
drop policy "couple can read media" on storage.objects;

create policy "couple can do everything" on public.items
  for all to authenticated
  using ((select auth.jwt() ->> 'email') = 'our-story@example.com')
  with check ((select auth.jwt() ->> 'email') = 'our-story@example.com');
create policy "couple can do everything" on public.settings
  for all to authenticated
  using ((select auth.jwt() ->> 'email') = 'our-story@example.com')
  with check ((select auth.jwt() ->> 'email') = 'our-story@example.com');
create policy "couple can do everything" on public.push_subscriptions
  for all to authenticated
  using ((select auth.jwt() ->> 'email') = 'our-story@example.com')
  with check ((select auth.jwt() ->> 'email') = 'our-story@example.com');
create policy "couple can read" on public.private_content
  for select to authenticated
  using ((select auth.jwt() ->> 'email') = 'our-story@example.com');

create policy "couple can use uploads" on storage.objects
  for all to authenticated
  using (bucket_id = 'uploads' and (select auth.jwt() ->> 'email') = 'our-story@example.com')
  with check (bucket_id = 'uploads' and (select auth.jwt() ->> 'email') = 'our-story@example.com');
create policy "couple can read media" on storage.objects
  for select to authenticated
  using (bucket_id = 'media' and (select auth.jwt() ->> 'email') = 'our-story@example.com');

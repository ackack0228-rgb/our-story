-- 후기 per person and 일상 식사 photos.
--   reviews  one person's review of a 후기 record someone else made, id = `${archiveId}_${who}`
--   meals    an everyday meal photo with a one-line memo (집밥 · 외식 · 간식)
alter table public.items drop constraint items_collection_check;
alter table public.items add constraint items_collection_check
  check (collection in ('places','doodles','notes','bucket','moods','archive','votes','pokes','events','answers','reactions','balance','games','comments','reviews','meals'));

-- Both phones share one login, so the database cannot tell who is writing. What it can hold is the
-- shape: a review row's id names the person it belongs to, so saving one person's review can never
-- land on the other's row, and its rating is a whole star count. coalesce: a check that comes out
-- NULL (a missing field) would otherwise pass.
alter table public.items add constraint items_reviews_check check (
  collection <> 'reviews' or coalesce(
    data->>'who' in ('A', 'B')
    and data->>'archiveId' <> ''
    and id = (data->>'archiveId') || '_' || (data->>'who')
    and case when jsonb_typeof(data->'rating') = 'number' then (data->'rating')::numeric in (1, 2, 3, 4, 5) else false end,
    false
  )
);

alter table public.items add constraint items_meals_check check (
  collection <> 'meals' or coalesce(
    data->>'createdBy' in ('A', 'B')
    and data->>'photoUrl' <> ''
    and data->>'kind' in ('home', 'out', 'snack'),
    false
  )
);

-- Whoever made a 후기 record or a meal photo stays its maker: an edit cannot hand it to the other person.
create or replace function public.keep_item_author()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.collection in ('archive', 'meals') and (old.data->'createdBy') is distinct from (new.data->'createdBy') then
    raise exception 'the author of %/% cannot change', new.collection, new.id;
  end if;
  return new;
end;
$$;

revoke execute on function public.keep_item_author() from public, anon, authenticated;

create trigger items_keep_author
  before update on public.items
  for each row
  execute function public.keep_item_author();

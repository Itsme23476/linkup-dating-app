-- Linkup backend schema (initial)
-- Applied to Supabase project: flntgjcsqgxaujweffqa
-- Tables: profiles, photos, swipes, matches, messages
-- Plus: signup->profile trigger, mutual-like->match trigger, RLS, discovery
-- deck function, storage bucket for photos, realtime, and security hardening.

-- ============ CORE TABLES ============
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default 'New user',
  birthdate date,
  gender text check (gender in ('male','female','nonbinary')),
  interested_in text[] not null default array['male','female','nonbinary'],
  bio text not null default '',
  job text,
  latitude double precision,
  longitude double precision,
  last_active timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.photos (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  url text not null,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index photos_profile_idx on public.photos(profile_id);

create table public.swipes (
  id uuid primary key default gen_random_uuid(),
  swiper_id uuid not null references public.profiles(id) on delete cascade,
  swipee_id uuid not null references public.profiles(id) on delete cascade,
  direction text not null check (direction in ('like','pass','superlike')),
  created_at timestamptz not null default now(),
  unique (swiper_id, swipee_id),
  check (swiper_id <> swipee_id)
);
create index swipes_swipee_idx on public.swipes(swipee_id);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references public.profiles(id) on delete cascade,
  user_b uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_a, user_b),
  check (user_a < user_b)
);
create index matches_user_a_idx on public.matches(user_a);
create index matches_user_b_idx on public.matches(user_b);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (length(content) between 1 and 2000),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index messages_match_idx on public.messages(match_id, created_at);

-- ============ TRIGGERS ============
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', 'New user'));
  return new;
end; $$;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.handle_swipe()
returns trigger language plpgsql security definer set search_path = public as $$
declare reciprocal_exists boolean; a uuid; b uuid;
begin
  if new.direction not in ('like','superlike') then return new; end if;
  select exists (
    select 1 from public.swipes s
    where s.swiper_id = new.swipee_id and s.swipee_id = new.swiper_id
      and s.direction in ('like','superlike')
  ) into reciprocal_exists;
  if reciprocal_exists then
    if new.swiper_id < new.swipee_id then a := new.swiper_id; b := new.swipee_id;
    else a := new.swipee_id; b := new.swiper_id; end if;
    insert into public.matches (user_a, user_b) values (a, b)
    on conflict (user_a, user_b) do nothing;
  end if;
  return new;
end; $$;
create trigger on_swipe_created
  after insert on public.swipes
  for each row execute function public.handle_swipe();

-- trigger functions must not be RPC-callable
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.handle_swipe() from public, anon, authenticated;

-- ============ ROW LEVEL SECURITY ============
alter table public.profiles enable row level security;
alter table public.photos   enable row level security;
alter table public.swipes   enable row level security;
alter table public.matches  enable row level security;
alter table public.messages enable row level security;

create policy profiles_select on public.profiles for select to authenticated using (true);
create policy profiles_insert on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy profiles_update on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy photos_select on public.photos for select to authenticated using (true);
create policy photos_insert on public.photos for insert to authenticated with check ((select auth.uid()) = profile_id);
create policy photos_update on public.photos for update to authenticated
  using ((select auth.uid()) = profile_id) with check ((select auth.uid()) = profile_id);
create policy photos_delete on public.photos for delete to authenticated using ((select auth.uid()) = profile_id);

create policy swipes_select on public.swipes for select to authenticated using ((select auth.uid()) = swiper_id);
create policy swipes_insert on public.swipes for insert to authenticated with check ((select auth.uid()) = swiper_id);

create policy matches_select on public.matches for select to authenticated using ((select auth.uid()) in (user_a, user_b));
create policy matches_delete on public.matches for delete to authenticated using ((select auth.uid()) in (user_a, user_b));

create policy messages_select on public.messages for select to authenticated
  using (exists (select 1 from public.matches m where m.id = match_id and (select auth.uid()) in (m.user_a, m.user_b)));
create policy messages_insert on public.messages for insert to authenticated
  with check ((select auth.uid()) = sender_id
    and exists (select 1 from public.matches m where m.id = match_id and (select auth.uid()) in (m.user_a, m.user_b)));
create policy messages_update on public.messages for update to authenticated
  using (exists (select 1 from public.matches m where m.id = match_id and (select auth.uid()) in (m.user_a, m.user_b)))
  with check (exists (select 1 from public.matches m where m.id = match_id and (select auth.uid()) in (m.user_a, m.user_b)));

-- ============ DISCOVERY DECK ============
create or replace function public.get_deck(max_results int default 20)
returns table (
  id uuid, name text, birthdate date, gender text, bio text, job text,
  latitude double precision, longitude double precision, photos text[]
) language sql stable security invoker set search_path = public as $$
  with me as (select * from public.profiles where id = auth.uid())
  select p.id, p.name, p.birthdate, p.gender, p.bio, p.job, p.latitude, p.longitude,
    coalesce(array(select ph.url from public.photos ph where ph.profile_id = p.id order by ph.position), '{}') as photos
  from public.profiles p, me
  where p.id <> me.id
    and not exists (select 1 from public.swipes s where s.swiper_id = me.id and s.swipee_id = p.id)
    and (p.gender is null or p.gender = any (me.interested_in))
    and (me.gender is null or me.gender = any (p.interested_in))
  order by random()
  limit max_results;
$$;

create or replace function public.get_matches()
returns table (
  match_id uuid, matched_at timestamptz, profile_id uuid, name text, birthdate date,
  bio text, job text, photos text[], last_message text, last_message_at timestamptz,
  last_message_from_me boolean
) language sql stable security invoker set search_path = public as $$
  select m.id, m.created_at, other.id, other.name, other.birthdate, other.bio, other.job,
    coalesce(array(select ph.url from public.photos ph where ph.profile_id = other.id order by ph.position), '{}'),
    lm.content, lm.created_at, (lm.sender_id = auth.uid())
  from public.matches m
  join public.profiles other
    on other.id = case when m.user_a = auth.uid() then m.user_b else m.user_a end
  left join lateral (
    select content, created_at, sender_id from public.messages msg
    where msg.match_id = m.id order by msg.created_at desc limit 1
  ) lm on true
  where auth.uid() in (m.user_a, m.user_b)
  order by coalesce(lm.created_at, m.created_at) desc;
$$;

-- ============ STORAGE ============
insert into storage.buckets (id, name, public)
values ('profile-photos', 'profile-photos', true)
on conflict (id) do nothing;

create policy "users upload own profile photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "users update own profile photos" on storage.objects for update to authenticated
  using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "users delete own profile photos" on storage.objects for delete to authenticated
  using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ============ REALTIME ============
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.matches;
alter table public.messages replica identity full;

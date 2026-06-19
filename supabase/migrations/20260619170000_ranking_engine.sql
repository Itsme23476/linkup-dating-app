-- Linkup ranking/recommendation engine (Stages 1-6)
-- Applied to project flntgjcsqgxaujweffqa. Each stage adds a term to get_deck's
-- score; reciprocity is a hard top-sort, the rest blend into a weighted score.

-- ===== STAGE 1: HARD FILTERS =====
alter table public.profiles
  add column if not exists min_age int not null default 18,
  add column if not exists max_age int not null default 100,
  add column if not exists max_distance_km int not null default 160;

create table if not exists public.blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
alter table public.blocks enable row level security;
create policy blocks_select on public.blocks for select to authenticated using ((select auth.uid()) = blocker_id);
create policy blocks_insert on public.blocks for insert to authenticated with check ((select auth.uid()) = blocker_id);
create policy blocks_delete on public.blocks for delete to authenticated using ((select auth.uid()) = blocker_id);

create or replace function public.distance_km(
  lat1 double precision, lon1 double precision, lat2 double precision, lon2 double precision
) returns double precision language sql immutable set search_path = public as $$
  select case
    when lat1 is null or lon1 is null or lat2 is null or lon2 is null then null
    else 6371 * 2 * asin(sqrt(
      power(sin(radians(lat2 - lat1) / 2), 2) +
      cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lon2 - lon1) / 2), 2)))
  end;
$$;

-- ===== STAGE 4: DESIRABILITY (ELO) =====
alter table public.profiles add column if not exists desirability double precision not null default 1500;
create index if not exists profiles_desirability_idx on public.profiles(desirability);

-- swipe trigger: ELO update on the swipee, then mutual-like match logic
create or replace function public.handle_swipe()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  reciprocal_exists boolean; a uuid; b uuid;
  r_swiper double precision; r_swipee double precision; expected double precision; outcome double precision;
begin
  select desirability into r_swiper from public.profiles where id = new.swiper_id;
  select desirability into r_swipee from public.profiles where id = new.swipee_id;
  if r_swiper is not null and r_swipee is not null then
    expected := 1.0 / (1 + power(10, (r_swiper - r_swipee) / 400.0));
    outcome  := case when new.direction in ('like','superlike') then 1 else 0 end;
    update public.profiles set desirability = r_swipee + 32 * (outcome - expected) where id = new.swipee_id;
  end if;

  if new.direction not in ('like','superlike') then return new; end if;
  select exists (
    select 1 from public.swipes s
    where s.swiper_id = new.swipee_id and s.swipee_id = new.swiper_id and s.direction in ('like','superlike')
  ) into reciprocal_exists;
  if reciprocal_exists then
    if new.swiper_id < new.swipee_id then a := new.swiper_id; b := new.swipee_id;
    else a := new.swipee_id; b := new.swiper_id; end if;
    insert into public.matches (user_a, user_b) values (a, b) on conflict (user_a, user_b) do nothing;
  end if;
  return new;
end; $$;
revoke execute on function public.handle_swipe() from public, anon, authenticated;

-- ===== STAGE 5: COLLABORATIVE FILTERING =====
create table if not exists public.recommendations (
  user_id uuid not null references public.profiles(id) on delete cascade,
  recommended_id uuid not null references public.profiles(id) on delete cascade,
  score double precision not null,
  computed_at timestamptz not null default now(),
  primary key (user_id, recommended_id)
);
alter table public.recommendations enable row level security;
create policy recommendations_select on public.recommendations for select to authenticated using ((select auth.uid()) = user_id);

create or replace function public.refresh_recommendations()
returns void language plpgsql security definer set search_path = public as $$
begin
  truncate public.recommendations;
  insert into public.recommendations (user_id, recommended_id, score, computed_at)
  with likes as (select swiper_id, swipee_id from public.swipes where direction in ('like','superlike')),
  neighbors as (
    select a.swiper_id as u, b.swiper_id as v, count(*) as overlap
    from likes a join likes b on a.swipee_id = b.swipee_id and a.swiper_id <> b.swiper_id
    group by a.swiper_id, b.swiper_id
  ),
  recs as (
    select n.u as user_id, l.swipee_id as recommended_id, sum(n.overlap) as score
    from neighbors n join likes l on l.swiper_id = n.v
    where l.swipee_id <> n.u
      and not exists (select 1 from public.swipes s where s.swiper_id = n.u and s.swipee_id = l.swipee_id)
    group by n.u, l.swipee_id
  )
  select user_id, recommended_id, score, now() from recs;
end; $$;
revoke execute on function public.refresh_recommendations() from public, anon, authenticated;

-- ===== STAGE 6: LEARNED MODEL (logistic regression on swipe history) =====
create table if not exists public.model_coeffs (
  id int primary key default 1,
  bias double precision not null default 0, w_age double precision not null default 0,
  w_dist double precision not null default 0, w_desir double precision not null default 0,
  w_recip double precision not null default 0, n_samples int not null default 0,
  trained_at timestamptz, check (id = 1)
);
insert into public.model_coeffs (id) values (1) on conflict (id) do nothing;
alter table public.model_coeffs enable row level security;
create policy model_coeffs_select on public.model_coeffs for select to authenticated using (true);

create or replace function public.train_match_model(epochs int default 300, lr double precision default 0.3)
returns void language plpgsql security definer set search_path = public as $$
declare
  b double precision; wa double precision; wd double precision; wde double precision; wr double precision;
  gb double precision; ga double precision; gd double precision; gde double precision; gr double precision; n int;
begin
  create temp table _train on commit drop as
  select (case when s.direction in ('like','superlike') then 1.0 else 0.0 end) as y,
    coalesce(abs(date_part('year', age(a.birthdate)) - date_part('year', age(c.birthdate))) / 20.0, 0) as f_age,
    coalesce(public.distance_km(a.latitude,a.longitude,c.latitude,c.longitude) / 160.0, 0) as f_dist,
    abs(a.desirability - c.desirability) / 400.0 as f_desir,
    (case when exists (select 1 from public.swipes s2 where s2.swiper_id = c.id and s2.swipee_id = a.id
        and s2.direction in ('like','superlike')) then 1.0 else 0.0 end) as f_recip
  from public.swipes s
  join public.profiles a on a.id = s.swiper_id
  join public.profiles c on c.id = s.swipee_id;

  select count(*) into n from _train;
  if n = 0 then return; end if;
  select bias, w_age, w_dist, w_desir, w_recip into b, wa, wd, wde, wr from public.model_coeffs where id = 1;

  for i in 1..epochs loop
    select avg(p - y), avg((p - y)*f_age), avg((p - y)*f_dist), avg((p - y)*f_desir), avg((p - y)*f_recip)
    into gb, ga, gd, gde, gr
    from (select y, f_age, f_dist, f_desir, f_recip,
      1.0 / (1.0 + exp(-(b + wa*f_age + wd*f_dist + wde*f_desir + wr*f_recip))) as p from _train) q;
    b := b - lr*gb; wa := wa - lr*ga; wd := wd - lr*gd; wde := wde - lr*gde; wr := wr - lr*gr;
  end loop;

  update public.model_coeffs set bias=b, w_age=wa, w_dist=wd, w_desir=wde, w_recip=wr, n_samples=n, trained_at=now() where id = 1;
end; $$;
revoke execute on function public.train_match_model(int, double precision) from public, anon, authenticated;

-- ===== FINAL get_deck: all six stages =====
create or replace function public.get_deck(max_results int default 20)
returns table (
  id uuid, name text, birthdate date, gender text, bio text, job text,
  latitude double precision, longitude double precision, photos text[]
) language sql stable security invoker set search_path = public as $$
  with coef as (select * from public.model_coeffs where id = 1),
  me as (select * from public.profiles where id = auth.uid()),
  candidates as (
    select p.*,
      public.distance_km(me.latitude, me.longitude, p.latitude, p.longitude) as dist,
      exists (select 1 from public.swipes s where s.swiper_id = p.id and s.swipee_id = me.id
              and s.direction in ('like','superlike')) as liked_me,
      coalesce((select r.score from public.recommendations r
                where r.user_id = me.id and r.recommended_id = p.id), 0) as coll_score
    from public.profiles p, me
    where p.id <> me.id
      and not exists (select 1 from public.swipes s where s.swiper_id = me.id and s.swipee_id = p.id)
      and not exists (select 1 from public.blocks b
        where (b.blocker_id = me.id and b.blocked_id = p.id) or (b.blocker_id = p.id and b.blocked_id = me.id))
      and (p.gender is null or p.gender = any (me.interested_in))
      and (me.gender is null or me.gender = any (p.interested_in))
      and (p.birthdate is null or date_part('year', age(p.birthdate)) between me.min_age and me.max_age)
      and (public.distance_km(me.latitude, me.longitude, p.latitude, p.longitude) is null
           or public.distance_km(me.latitude, me.longitude, p.latitude, p.longitude) <= me.max_distance_km)
  ),
  scored as (
    select c.*,
      1.0 / (1.0 + exp(-(
        coef.bias
        + coef.w_age   * coalesce(abs(date_part('year', age(me.birthdate)) - date_part('year', age(c.birthdate))) / 20.0, 0)
        + coef.w_dist  * coalesce(c.dist / 160.0, 0)
        + coef.w_desir * abs(me.desirability - c.desirability) / 400.0
        + coef.w_recip * (case when c.liked_me then 1.0 else 0.0 end)
      ))) as model_p
    from candidates c, me, coef
  )
  select s.id, s.name, s.birthdate, s.gender, s.bio, s.job, s.latitude, s.longitude,
    coalesce(array(select ph.url from public.photos ph where ph.profile_id = s.id order by ph.position), '{}')
  from scored s, me
  order by
    (case when s.liked_me then 1 else 0 end) desc,                                       -- Stage 3 reciprocity
    ( 0.25 * coalesce(1 - least(s.dist / nullif(me.max_distance_km, 0), 1), 0.3)         -- Stage 2 proximity
    + 0.15 * exp(- extract(epoch from (now() - s.last_active)) / 604800.0)               -- Stage 2 activity
    + 0.15 * (1 - least(abs(me.desirability - s.desirability) / 400.0, 1))               -- Stage 4 desirability
    + 0.20 * (1 - exp(- s.coll_score / 3.0))                                             -- Stage 5 collaborative
    + 0.25 * s.model_p ) desc,                                                           -- Stage 6 learned model
    s.dist asc nulls last
  limit max_results;
$$;

-- ===== SCHEDULES =====
-- nightly collaborative-filtering refresh + weekly model retrain
select cron.schedule('refresh-recommendations', '0 3 * * *', $$select public.refresh_recommendations()$$);
select cron.schedule('train-match-model', '0 4 * * 1', $$select public.train_match_model()$$);

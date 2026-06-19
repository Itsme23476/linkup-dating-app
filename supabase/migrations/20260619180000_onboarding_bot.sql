-- Linkup guided onboarding + demo bot + email-verification removal.
-- NOTE: get_deck, refresh_recommendations, and train_match_model were also updated
-- to exclude is_bot profiles/swipes (final versions live in the DB; see project).

-- ===== Remove email verification (auto-confirm new signups) =====
create or replace function public.auto_confirm_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.email_confirmed_at is null then new.email_confirmed_at := now(); end if;
  return new;
end; $$;
drop trigger if exists auto_confirm_on_signup on auth.users;
create trigger auto_confirm_on_signup before insert on auth.users
  for each row execute function public.auto_confirm_user();
revoke execute on function public.auto_confirm_user() from public, anon, authenticated;

-- ===== Onboarding state + bot flag =====
alter table public.profiles
  add column if not exists onboarding_completed boolean not null default false,
  add column if not exists is_bot boolean not null default false;
-- mark all pre-existing accounts as already-onboarded so they don't get forced through it
update public.profiles set onboarding_completed = true where onboarding_completed = false;

-- The "Linkup Guide" demo bot is seeded as an auth user with is_bot = true,
-- a dicebear robot avatar, and a self-identifying bio.

-- ===== New users: profile + pending like FROM the bot (guaranteed match) =====
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare bot uuid;
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', 'New user'));
  select id into bot from public.profiles where is_bot limit 1;
  if bot is not null and bot <> new.id then
    insert into public.swipes (swiper_id, swipee_id, direction) values (bot, new.id, 'like')
    on conflict do nothing;
  end if;
  return new;
end; $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- ===== Bot greets first when matched =====
create or replace function public.handle_bot_greeting()
returns trigger language plpgsql security definer set search_path = public as $$
declare bot uuid;
begin
  select id into bot from public.profiles where id in (new.user_a, new.user_b) and is_bot limit 1;
  if bot is not null then
    insert into public.messages (match_id, sender_id, content)
    values (new.id, bot, '👋 Hey! I''m the Linkup demo bot. We matched because we both swiped right. Send me a message to finish setup — then you''re ready for the real thing!');
  end if;
  return new;
end; $$;
drop trigger if exists on_match_bot_greeting on public.matches;
create trigger on_match_bot_greeting after insert on public.matches
  for each row execute function public.handle_bot_greeting();
revoke execute on function public.handle_bot_greeting() from public, anon, authenticated;

-- ===== Bot replies once to the user's first message =====
create or replace function public.handle_bot_reply()
returns trigger language plpgsql security definer set search_path = public as $$
declare bot uuid; ua uuid; ub uuid;
begin
  select user_a, user_b into ua, ub from public.matches where id = new.match_id;
  select id into bot from public.profiles where id in (ua, ub) and is_bot limit 1;
  if bot is null then return new; end if;
  if new.sender_id = bot then return new; end if;
  if (select count(*) from public.messages m where m.match_id = new.match_id and m.sender_id <> bot) > 1 then
    return new;
  end if;
  insert into public.messages (match_id, sender_id, content)
  values (new.match_id, bot, '🎉 Nice — that''s exactly how it works! You''re all set. Head back to Discover and start matching for real.');
  return new;
end; $$;
drop trigger if exists on_user_message_bot_reply on public.messages;
create trigger on_user_message_bot_reply after insert on public.messages
  for each row execute function public.handle_bot_reply();
revoke execute on function public.handle_bot_reply() from public, anon, authenticated;

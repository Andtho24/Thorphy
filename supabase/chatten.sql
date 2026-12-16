-- ============================================================
--  Thorphy – chatte-teller og Grunnlegger-merke
--  Lim inn alt i Supabase: SQL Editor → New query → Run.
--  Trygt å kjøre flere ganger. Krever at oppsett.sql er kjørt først
--  (funksjonen public.is_admin() brukes her).
-- ============================================================

-- 1) Alle som har skrevet i chatten (Twitch sin bruker-ID er nøkkelen)
create table if not exists public.chatters (
  user_id       text primary key,
  login         text not null,
  display_name  text not null,
  color         text,
  messages      int not null default 0,   -- antall meldinger
  minutes       int not null default 0,   -- aktive minutter (maks ett per minutt)
  days          int not null default 0,   -- antall streamdager med minst én melding
  last_day      text,                     -- 'ÅÅÅÅ-MM-DD'
  first_seen    bigint,
  last_seen     bigint,
  founder_no    int unique check (founder_no between 1 and 10),  -- grunnleggerne: de 10 første
  hidden        boolean not null default false,                  -- !skjulmeg i chatten
  blocked       boolean default false                            -- fjernet av deg (bot/spam): telles aldri og vises ikke
);
-- For deg som kjørte en eldre versjon av fila:
alter table public.chatters add column if not exists blocked boolean default false;

-- 2) Tall per måned (til «Denne måneden»)
create table if not exists public.chat_months (
  user_id   text not null references public.chatters (user_id) on delete cascade,
  month     text not null,                -- 'ÅÅÅÅ-MM'
  messages  int not null default 0,
  minutes   int not null default 0,
  days      int not null default 0,
  last_day  text,
  primary key (user_id, month)
);

-- 3) Sikkerhetsregler: alle kan lese (unntatt de som har skjult seg), bare admin kan skrive
alter table public.chatters enable row level security;
alter table public.chat_months enable row level security;

drop policy if exists "Alle kan lese chattere" on public.chatters;
drop policy if exists "Admin kan legge til chattere" on public.chatters;
drop policy if exists "Admin kan endre chattere" on public.chatters;
drop policy if exists "Admin kan slette chattere" on public.chatters;
create policy "Alle kan lese chattere" on public.chatters for select using ((not hidden and not coalesce(blocked, false)) or public.is_admin());
create policy "Admin kan legge til chattere" on public.chatters for insert to authenticated with check (public.is_admin());
create policy "Admin kan endre chattere" on public.chatters for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Admin kan slette chattere" on public.chatters for delete to authenticated using (public.is_admin());

drop policy if exists "Alle kan lese chattetall" on public.chat_months;
drop policy if exists "Admin kan legge til chattetall" on public.chat_months;
drop policy if exists "Admin kan endre chattetall" on public.chat_months;
drop policy if exists "Admin kan slette chattetall" on public.chat_months;
create policy "Alle kan lese chattetall" on public.chat_months for select using (true);
create policy "Admin kan legge til chattetall" on public.chat_months for insert to authenticated with check (public.is_admin());
create policy "Admin kan endre chattetall" on public.chat_months for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Admin kan slette chattetall" on public.chat_months for delete to authenticated using (public.is_admin());

grant select on public.chatters, public.chat_months to anon, authenticated;
grant insert, update, delete on public.chatters, public.chat_months to authenticated;

-- 4) Grunnleggere som har skjult seg: alle får vite at plassen er tatt, men ikke av hvem
create or replace function public.hidden_founders()
returns table (founder_no int, first_seen bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select founder_no, first_seen from public.chatters where hidden and not coalesce(blocked, false) and founder_no is not null;
$$;

grant execute on function public.hidden_founders() to anon, authenticated;

-- ============================================================
--  Thorphy – oppsett av Supabase
--  Lim inn alt i Supabase: SQL Editor → New query → Run.
--  Trygt å kjøre flere ganger.
-- ============================================================

-- 1) Hvem er admin? Bare brukere i denne tabellen kan endre noe.
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.admins enable row level security;
-- Ingen regler her med vilje: tabellen leses bare av funksjonen under og i Supabase-dashbordet.

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

grant execute on function public.is_admin() to anon, authenticated;

-- 2) Hovedtabellen: spillene i loggen
create table if not exists public.games (
  id              text primary key,
  title           text not null,
  status          text not null default 'backlog'
                  check (status in ('playing', 'completed', 'planned', 'backlog')),
  platform        text not null default 'PS5',
  genre           text,
  release_year    int check (release_year between 1950 and 2100),
  completed_date  text,          -- 'ÅÅÅÅ-MM', f.eks. '2025-08'
  planned_for     text,          -- 'ÅÅÅÅ-MM'
  hours           numeric not null default 0,
  platinum        boolean not null default false,
  trophies_earned int,
  trophies_total  int,
  progress        int not null default 0,
  status_note     text,
  notes           text,
  ratings         jsonb not null default '{}'::jsonb,
  cover           text,          -- offentlig bilde-URL
  up_next         boolean not null default false,
  added_at        bigint,
  updated_at      bigint
);

-- 3) Ekstra spill til «Høyere eller lavere»
create table if not exists public.higher_lower_games (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  release_year int not null check (release_year between 1950 and 2100),
  cover_url    text,
  created_at   timestamptz not null default now()
);
-- Spill du fjerner fra poolen på siden, lagres som en rad med cover_url = 'skjult'.
-- Slett raden for å få spillet tilbake (eller bruk «Legg tilbake» under «Fjernet»).

-- 4) Sikkerhetsregler: alle kan lese, bare admin kan skrive
alter table public.games enable row level security;
alter table public.higher_lower_games enable row level security;

drop policy if exists "Alle kan lese spill" on public.games;
drop policy if exists "Admin kan legge til spill" on public.games;
drop policy if exists "Admin kan endre spill" on public.games;
drop policy if exists "Admin kan slette spill" on public.games;
create policy "Alle kan lese spill" on public.games for select using (true);
create policy "Admin kan legge til spill" on public.games for insert to authenticated with check (public.is_admin());
create policy "Admin kan endre spill" on public.games for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Admin kan slette spill" on public.games for delete to authenticated using (public.is_admin());

drop policy if exists "Alle kan lese spillpoolen" on public.higher_lower_games;
drop policy if exists "Admin kan legge til i spillpoolen" on public.higher_lower_games;
drop policy if exists "Admin kan endre spillpoolen" on public.higher_lower_games;
drop policy if exists "Admin kan slette fra spillpoolen" on public.higher_lower_games;
create policy "Alle kan lese spillpoolen" on public.higher_lower_games for select using (true);
create policy "Admin kan legge til i spillpoolen" on public.higher_lower_games for insert to authenticated with check (public.is_admin());
create policy "Admin kan endre spillpoolen" on public.higher_lower_games for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Admin kan slette fra spillpoolen" on public.higher_lower_games for delete to authenticated using (public.is_admin());

grant select on public.games, public.higher_lower_games to anon, authenticated;
grant insert, update, delete on public.games, public.higher_lower_games to authenticated;

-- 5) Bildelagring: offentlig bøtte «covers» som bare admin kan laste opp til
insert into storage.buckets (id, name, public)
values ('covers', 'covers', true)
on conflict (id) do update set public = true;

drop policy if exists "Alle kan se cover" on storage.objects;
drop policy if exists "Admin kan laste opp cover" on storage.objects;
drop policy if exists "Admin kan endre cover" on storage.objects;
drop policy if exists "Admin kan slette cover" on storage.objects;
create policy "Alle kan se cover" on storage.objects for select using (bucket_id = 'covers');
create policy "Admin kan laste opp cover" on storage.objects for insert to authenticated with check (bucket_id = 'covers' and public.is_admin());
create policy "Admin kan endre cover" on storage.objects for update to authenticated using (bucket_id = 'covers' and public.is_admin());
create policy "Admin kan slette cover" on storage.objects for delete to authenticated using (bucket_id = 'covers' and public.is_admin());

-- ============================================================
--  6) Gjør deg selv til admin (kjør ETTER at du har laget brukeren din
--     under Authentication → Users → Add user). Bytt ut e-posten:
--
--  insert into public.admins (user_id)
--  select id from auth.users where email = 'din@epost.no'
--  on conflict do nothing;
-- ============================================================

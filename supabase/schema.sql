-- Run in Supabase SQL editor. Single account MVP, but every row is authenticated and RLS-scoped.
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create table if not exists public.exercises (
  id text primary key,
  name text not null,
  muscle text not null,
  weight_unit text not null default 'machine_total' check (weight_unit in ('machine_total','per_dumbbell','bodyweight'))
);
create table if not exists public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'active' check(status in ('active','completed')),
  notes text
);
create table if not exists public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null references public.workout_sessions(id) on delete cascade,
  exercise_id text not null references public.exercises(id),
  set_index int not null check(set_index between 1 and 30),
  weight_kg numeric(7,2) check(weight_kg is null or weight_kg >= 0),
  reps int check(reps is null or reps between 0 and 1000),
  duration_sec int check(duration_sec is null or duration_sec between 0 and 86400),
  rpe numeric(3,1) check(rpe is null or rpe between 1 and 10),
  completed_at timestamptz not null,
  client_event_id uuid not null,
  unique(user_id, client_event_id),
  unique(session_id, exercise_id, set_index)
);
create index if not exists idx_workout_sets_user_time on public.workout_sets(user_id, completed_at desc);
create index if not exists idx_sessions_user_time on public.workout_sessions(user_id, started_at desc);

-- Ensure sets cannot point to another user's session; robust even if a caller forges UUIDs.
create or replace function public.verify_set_session_owner() returns trigger as $$
begin
  if not exists(select 1 from public.workout_sessions s where s.id=new.session_id and s.user_id=new.user_id)
  then raise exception 'Session must belong to same user'; end if;
  return new;
end; $$ language plpgsql set search_path=public;
drop trigger if exists verify_set_session_owner on public.workout_sets;
create trigger verify_set_session_owner before insert or update on public.workout_sets
for each row execute function public.verify_set_session_owner();

alter table public.exercises enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.workout_sets enable row level security;
revoke all on public.exercises, public.workout_sessions, public.workout_sets from anon;
grant select on public.exercises to authenticated;
grant select, insert, update, delete on public.workout_sessions to authenticated;
grant select, insert, update, delete on public.workout_sets to authenticated;
drop policy if exists exercises_read on public.exercises;
create policy exercises_read on public.exercises for select to authenticated using (true);
drop policy if exists sessions_owner on public.workout_sessions;
create policy sessions_owner on public.workout_sessions for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
drop policy if exists sets_owner on public.workout_sets;
create policy sets_owner on public.workout_sets for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);

insert into public.exercises(id,name,muscle,weight_unit) values
('leg_press','腿举机','腿/臀','machine_total'),
('chest_press','器械推胸','胸','machine_total'),
('lat_pulldown','高位下拉','背','machine_total'),
('db_rdl','哑铃罗马尼亚硬拉','腿后侧/臀','per_dumbbell'),
('shoulder_press','器械推肩','肩','machine_total'),
('plank','平板支撑','核心','bodyweight')
on conflict(id) do nothing;

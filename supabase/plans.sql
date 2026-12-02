begin;
create table if not exists public.workout_plans (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 title text not null check(length(title) between 1 and 120),
 scheduled_on date not null,
 notes text not null default '',
 exercises jsonb not null,
 status text not null default 'draft' check(status in ('draft','published','archived')),
 created_at timestamptz not null default now()
);
alter table public.workout_plans enable row level security;
grant select,insert,update on public.workout_plans to authenticated;
revoke all on public.workout_plans from anon;
drop policy if exists plans_owner on public.workout_plans;
create policy plans_owner on public.workout_plans for all to authenticated using(auth.uid()=user_id) with check(auth.uid()=user_id);
alter table public.workout_sessions add column if not exists plan_id uuid references public.workout_plans(id);
alter table public.workout_sessions add column if not exists plan_snapshot jsonb;

create or replace function public.validate_workout_plan() returns trigger language plpgsql set search_path=public as $$
declare item jsonb;
begin
 if TG_OP='UPDATE' and (new.exercises is distinct from old.exercises or new.title is distinct from old.title or new.notes is distinct from old.notes or new.scheduled_on is distinct from old.scheduled_on) and exists(select 1 from public.workout_sessions where plan_id=old.id) then raise exception 'Plan already used; create a new plan instead'; end if;
 if jsonb_typeof(new.exercises) is distinct from 'array' or jsonb_array_length(new.exercises) not between 1 and 20 then raise exception 'Plan needs 1-20 exercises'; end if;
 if (select count(distinct e->>'id') from jsonb_array_elements(new.exercises) e) <> jsonb_array_length(new.exercises) then raise exception 'Exercise IDs must be unique'; end if;
 for item in select * from jsonb_array_elements(new.exercises) loop
  if not exists(select 1 from public.exercises where id=item->>'id' and weight_unit=item->>'unit' and name=item->>'name' and muscle=item->>'muscle') or
   not (item ?& array['id','name','muscle','unit','targetSets','targetReps','weight','restSec']) or
   exists(select 1 from jsonb_each(item) where key in ('targetSets','targetReps','weight','restSec') and jsonb_typeof(value)<>'number') or
   (item->>'targetSets')::int not between 1 and 30 or (item->>'targetReps')::int not between 1 and 1000 or
   (item->>'weight')::numeric not between 0 and 99999 or (item->>'restSec')::int not between 0 and 1800 or
   item->>'unit' not in ('machine_total','per_dumbbell','bodyweight') then raise exception 'Invalid exercise target'; end if;
 end loop;
 return new;
end $$;
drop trigger if exists validate_workout_plan on public.workout_plans;
create trigger validate_workout_plan before insert or update on public.workout_plans for each row execute function public.validate_workout_plan();

create or replace function public.snapshot_workout_plan() returns trigger language plpgsql set search_path=public as $$
declare p public.workout_plans;
begin
 if TG_OP='UPDATE' then
  if new.plan_id is distinct from old.plan_id or new.plan_snapshot is distinct from old.plan_snapshot then raise exception 'Training plan snapshot is immutable'; end if;
 elsif new.plan_id is not null then
  select * into p from public.workout_plans where id=new.plan_id and user_id=new.user_id and status='published' for share;
  if not found then raise exception 'Published plan not found'; end if;
  new.plan_snapshot=jsonb_build_object('id',p.id,'title',p.title,'scheduled_on',p.scheduled_on,'notes',p.notes,'exercises',p.exercises);
 else new.plan_snapshot=null;
 end if;
 return new;
end $$;
drop trigger if exists snapshot_workout_plan on public.workout_sessions;
create trigger snapshot_workout_plan before insert or update on public.workout_sessions for each row execute function public.snapshot_workout_plan();

create table if not exists public.fitness_agent_tokens (
 user_id uuid primary key references auth.users(id) on delete cascade,
 token_hash text not null unique,
 expires_at timestamptz not null default now()+interval '90 days'
);
alter table public.fitness_agent_tokens enable row level security;
revoke all on public.fitness_agent_tokens from anon,authenticated;
create or replace function public.issue_fitness_agent_token() returns text language plpgsql security definer set search_path=public,extensions as $$
declare token text=encode(gen_random_bytes(32),'hex');
begin
 if auth.uid() is null then raise exception 'Login required'; end if;
 insert into public.fitness_agent_tokens(user_id,token_hash) values(auth.uid(),encode(digest(token,'sha256'),'hex')) on conflict(user_id) do update set token_hash=excluded.token_hash,expires_at=now()+interval '90 days';
 return token;
end $$;
create or replace function public.revoke_fitness_agent_token() returns void language sql security definer set search_path=public as $$ delete from public.fitness_agent_tokens where user_id=auth.uid() $$;

create or replace function public.fitness_agent(p_token text,p_action text,p_payload jsonb default '{}') returns jsonb language plpgsql security definer set search_path=public,extensions as $$
declare owner_id uuid; result jsonb; p public.workout_plans;
begin
 select user_id into owner_id from public.fitness_agent_tokens where token_hash=encode(digest(p_token,'sha256'),'hex') and expires_at>now();
 if owner_id is null then raise exception 'Connection expired or revoked'; end if;
 if p_action='list_exercises' then select jsonb_agg(e) into result from public.exercises e;
 elsif p_action='list_plans' then select jsonb_agg(t) into result from (select * from public.workout_plans where user_id=owner_id order by scheduled_on desc limit 100) t;
 elsif p_action='get_training_history' then
  select jsonb_agg(t) into result from (select s.*, (select coalesce(jsonb_agg(w order by w.completed_at),'[]') from public.workout_sets w where w.session_id=s.id and w.user_id=owner_id) as actual_sets from public.workout_sessions s where user_id=owner_id order by started_at desc limit 100) t;
 elsif p_action='create_workout_plan' then
  insert into public.workout_plans(user_id,title,scheduled_on,notes,exercises) values(owner_id,p_payload->>'title',(p_payload->>'scheduled_on')::date,coalesce(p_payload->>'notes',''),p_payload->'exercises') returning * into p; result=to_jsonb(p);
 elsif p_action='update_workout_plan' then
  update public.workout_plans set title=p_payload->>'title',scheduled_on=(p_payload->>'scheduled_on')::date,notes=coalesce(p_payload->>'notes',''),exercises=p_payload->'exercises' where id=(p_payload->>'id')::uuid and user_id=owner_id and status='draft' returning * into p;
  if not found then raise exception 'Editable draft not found'; end if; result=to_jsonb(p);
 elsif p_action in ('publish_workout_plan','archive_workout_plan') then
  update public.workout_plans set status=case when p_action='publish_workout_plan' then 'published' else 'archived' end where id=(p_payload->>'id')::uuid and user_id=owner_id returning * into p;
  if not found then raise exception 'Plan not found'; end if; result=to_jsonb(p);
 else raise exception 'Unsupported action'; end if;
 return coalesce(result,'[]');
end $$;
revoke all on function public.issue_fitness_agent_token(),public.revoke_fitness_agent_token(),public.fitness_agent(text,text,jsonb) from public;
grant execute on function public.issue_fitness_agent_token(),public.revoke_fitness_agent_token() to authenticated;
grant execute on function public.fitness_agent(text,text,jsonb) to anon,authenticated;
commit;

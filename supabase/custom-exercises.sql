begin;
alter table public.exercises add column if not exists user_id uuid references auth.users(id) on delete cascade;
alter table public.exercises add column if not exists tracking_mode text not null default 'reps' check(tracking_mode in ('reps','duration'));
update public.exercises set tracking_mode='duration' where id='plank';
create unique index if not exists exercises_owner_name on public.exercises(user_id,lower(name)) where user_id is not null;
drop policy if exists exercises_read on public.exercises;
create policy exercises_read on public.exercises for select to authenticated using(user_id is null or user_id=auth.uid());

create or replace function public.create_personal_exercise(p_payload jsonb,p_token text default null) returns jsonb
language plpgsql security definer set search_path=public,extensions as $$
declare owner_id uuid; ex public.exercises;
begin
 if p_token is null then owner_id=auth.uid();else
 select user_id into owner_id from public.fitness_agent_tokens where token_hash=encode(digest(p_token,'sha256'),'hex') and expires_at>now();end if;
 if owner_id is null then raise exception 'Login or valid connection required';end if;
 if length(trim(coalesce(p_payload->>'name',''))) not between 1 and 100 or length(trim(coalesce(p_payload->>'muscle',''))) not between 1 and 100 then raise exception 'Name and muscle required (1-100 characters)';end if;
 insert into public.exercises(id,user_id,name,muscle,weight_unit,tracking_mode) values('custom_'||gen_random_uuid(),owner_id,trim(p_payload->>'name'),trim(p_payload->>'muscle'),p_payload->>'weight_unit',p_payload->>'tracking_mode')
 on conflict do nothing returning * into ex;
 if ex.id is null then select * into ex from public.exercises where user_id=owner_id and lower(name)=lower(trim(p_payload->>'name'));
  if ex.weight_unit is distinct from p_payload->>'weight_unit' or ex.tracking_mode is distinct from p_payload->>'tracking_mode' or ex.muscle is distinct from trim(p_payload->>'muscle') then raise exception 'An exercise with this name has different settings';end if;
 end if;
 return to_jsonb(ex);
end $$;
revoke all on function public.create_personal_exercise(jsonb,text) from public;
grant execute on function public.create_personal_exercise(jsonb,text) to anon,authenticated;

-- Preserve all existing plan behavior while narrowing catalog reads and validation.
do $$ declare definition text;begin
 definition=pg_get_functiondef('public.fitness_agent(text,text,jsonb)'::regprocedure);
 definition=replace(definition,'from public.exercises e;', 'from public.exercises e where e.user_id is null or e.user_id=owner_id;');
 execute definition;
 definition=pg_get_functiondef('public.validate_workout_plan()'::regprocedure);
 definition=replace(definition,'where id=item->>''id'' and weight_unit=', 'where id=item->>''id'' and (user_id is null or user_id=new.user_id) and tracking_mode=coalesce(item->>''trackingMode'',case when item->>''id''=''plank'' then ''duration'' else ''reps'' end) and weight_unit=');
 execute definition;
end $$;

create or replace function public.verify_set_session_owner() returns trigger as $$
begin
 if not exists(select 1 from public.workout_sessions s where s.id=new.session_id and s.user_id=new.user_id) then raise exception 'Session must belong to same user';end if;
 if not exists(select 1 from public.exercises e where e.id=new.exercise_id and (e.user_id is null or e.user_id=new.user_id)) then raise exception 'Exercise not available for this user';end if;
 return new;
end; $$ language plpgsql set search_path=public;

create or replace function public.save_manual_activity(p_record jsonb) returns jsonb language plpgsql security definer set search_path=public as $$
declare owner_id uuid=auth.uid();row public.activities;
begin
 if owner_id is null then raise exception 'Login required';end if;
 if coalesce(p_record->>'started_at','') !~ '(Z|[+-][0-9]{2}:[0-9]{2})$' or (p_record->>'started_at')::timestamptz>now()+interval '10 minutes' then raise exception 'Valid past time with timezone required';end if;
 insert into public.activities(user_id,activity_type,started_at,duration_sec,distance_m,active_energy_kcal,avg_heart_rate,rpe,source,source_record_id,source_detail,notes)
 values(owner_id,p_record->>'activity_type',(p_record->>'started_at')::timestamptz,(p_record->>'duration_sec')::int,(p_record->>'distance_m')::numeric,(p_record->>'active_energy_kcal')::numeric,(p_record->>'avg_heart_rate')::int,(p_record->>'rpe')::numeric,'user_reported',(p_record->>'id')::uuid::text,'手机手动记录',coalesce(p_record->>'notes',''))
 on conflict do nothing returning * into row;
 if row.id is null then select * into row from public.activities where user_id=owner_id and source='user_reported' and (source_record_id=p_record->>'id' or (activity_type=p_record->>'activity_type' and started_at=(p_record->>'started_at')::timestamptz and duration_sec=(p_record->>'duration_sec')::int)) limit 1;end if;
 return to_jsonb(row);
end $$;
revoke all on function public.save_manual_activity(jsonb) from public;
grant execute on function public.save_manual_activity(jsonb) to authenticated;
commit;

begin;
alter table public.workout_sessions add column if not exists deleted_batch uuid;
alter table public.workout_sessions add column if not exists recorded_at timestamptz not null default now();
alter table public.workout_sets add column if not exists deleted_batch uuid;
alter table public.workout_sets add column if not exists recorded_at timestamptz not null default now();
alter table public.workout_sets add column if not exists updated_at timestamptz not null default now();
create or replace function public.edit_training_record(p_action text,p_data jsonb) returns jsonb language plpgsql security definer set search_path=public as $$
declare uid uuid=auth.uid(); s public.workout_sessions; w public.workout_sets; batch uuid; ex public.exercises; idx int;
begin
 if uid is null then raise exception 'Login required';end if;
 if p_action='undo' then
  batch=(p_data->>'batch')::uuid;
  update public.workout_sessions set deleted_batch=null where user_id=uid and deleted_batch=batch;
  update public.workout_sets set deleted_batch=null,updated_at=now() where user_id=uid and deleted_batch=batch;
  return '{}';
 end if;
 if p_action='create_session' then
  if (p_data->>'started_at')::timestamptz>now() then raise exception 'Training time must be in the past';end if;
  insert into public.workout_sessions(id,user_id,started_at,finished_at,status,notes) values((p_data->>'session_id')::uuid,uid,(p_data->>'started_at')::timestamptz,(p_data->>'started_at')::timestamptz,'completed',left(p_data->>'notes',1000)) on conflict(id) do nothing;
 end if;
 select * into s from public.workout_sessions where id=(p_data->>'session_id')::uuid and user_id=uid for update;
 if not found or s.deleted_batch is not null then raise exception 'Training not available';end if;
 if s.status<>'completed' then raise exception '请先结束训练并同步后再修改记录';end if;
 if p_action in ('delete_session','delete_set') then
  batch=gen_random_uuid();
  if p_action='delete_session' then
   update public.workout_sessions set deleted_batch=batch where id=s.id;
   update public.workout_sets set deleted_batch=batch,updated_at=now() where session_id=s.id and user_id=uid and deleted_batch is null;
  else update public.workout_sets set deleted_batch=batch,updated_at=now() where id=(p_data->>'id')::uuid and session_id=s.id and user_id=uid and deleted_batch is null;end if;
  return jsonb_build_object('batch',batch);
 end if;
 if p_action not in ('create_session','add_set','update_set') then raise exception 'Unknown action';end if;
 select * into ex from public.exercises where id=p_data->>'exercise_id' and (user_id is null or user_id=uid);
 if not found then raise exception 'Exercise unavailable';end if;
 if (p_data->>'completed_at')::timestamptz>now() then raise exception 'Set time must be in the past';end if;
 if p_action='update_set' then
  update public.workout_sets set weight_kg=(p_data->>'weight_kg')::numeric,reps=case when ex.tracking_mode='reps' then (p_data->>'amount')::int end,duration_sec=case when ex.tracking_mode='duration' then (p_data->>'amount')::int end,rpe=(p_data->>'rpe')::numeric,completed_at=(p_data->>'completed_at')::timestamptz,updated_at=now()
  where id=(p_data->>'id')::uuid and user_id=uid and session_id=s.id and exercise_id=ex.id and deleted_batch is null and updated_at=(p_data->>'updated_at')::timestamptz returning * into w;
  if not found then raise exception '记录已变更，请刷新后重试';end if;
 else
  select coalesce(max(set_index),0)+1 into idx from public.workout_sets where session_id=s.id and exercise_id=ex.id;
  insert into public.workout_sets(id,client_event_id,user_id,session_id,exercise_id,set_index,weight_kg,reps,duration_sec,rpe,completed_at)
  values((p_data->>'id')::uuid,(p_data->>'id')::uuid,uid,s.id,ex.id,idx,(p_data->>'weight_kg')::numeric,case when ex.tracking_mode='reps' then (p_data->>'amount')::int end,case when ex.tracking_mode='duration' then (p_data->>'amount')::int end,(p_data->>'rpe')::numeric,(p_data->>'completed_at')::timestamptz)
  on conflict(id) do nothing returning * into w;
 end if;
 return to_jsonb(w);
end $$;
revoke all on function public.edit_training_record(text,jsonb) from public;
grant execute on function public.edit_training_record(text,jsonb) to authenticated;
-- Soft-deleted rows remain available for undo, but never appear in AI history.
do $$ declare definition text;begin
 definition=pg_get_functiondef('public.fitness_agent(text,text,jsonb)'::regprocedure);
 definition=replace(definition,'w.user_id=owner_id)','w.user_id=owner_id and w.deleted_batch is null)');
 definition=replace(definition,'where user_id=owner_id order by started_at','where user_id=owner_id and deleted_batch is null order by started_at');execute definition;
end $$;
commit;

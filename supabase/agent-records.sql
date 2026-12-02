begin;
-- Reuse the phone's exact record-editing logic with an explicitly scoped token.
do $$ declare definition text;begin
 definition=pg_get_functiondef('public.edit_training_record(text,jsonb)'::regprocedure);
 definition=replace(definition,'edit_training_record(p_action text, p_data jsonb)','edit_training_record_scoped(p_action text, p_data jsonb, p_token text)');
 definition=replace(definition,'uid uuid=auth.uid();','uid uuid;');
 definition=replace(definition,'if uid is null then', 'select user_id into uid from public.fitness_agent_tokens where token_hash=encode(digest(p_token,''sha256''),''hex'') and expires_at>now(); if uid is null then');
 execute definition;
end $$;
alter function public.edit_training_record_scoped(text,jsonb,text) set search_path=public,extensions;
revoke all on function public.edit_training_record_scoped(text,jsonb,text) from public,anon,authenticated;
create table if not exists public.record_requests(
 user_id uuid not null references auth.users(id) on delete cascade,
 request_id uuid not null,
 payload jsonb not null,
 result jsonb,
 primary key(user_id,request_id)
);
alter table public.record_requests enable row level security;
revoke all on public.record_requests from anon,authenticated;
create or replace function public.agent_training_records(p_token text,p_action text,p_payload jsonb) returns jsonb
language plpgsql security definer set search_path=public,extensions as $$
declare uid uuid; previous public.record_requests; output_result jsonb; item jsonb; s public.workout_sessions; action text; data jsonb; request uuid=(p_payload->>'request_id')::uuid; sid uuid; ids jsonb='[]';
begin
 select user_id into uid from public.fitness_agent_tokens where token_hash=encode(digest(p_token,'sha256'),'hex') and expires_at>now();
 if uid is null then raise exception 'Connection expired or revoked';end if;
 if p_payload->'confirmed' is distinct from 'true'::jsonb or request is null then raise exception 'Confirmation and request_id required';end if;
 insert into public.record_requests(user_id,request_id,payload) values(uid,request,jsonb_build_object('action',p_action,'data',p_payload)) on conflict do nothing;
 select * into previous from public.record_requests where user_id=uid and request_id=request for update;
 if previous.payload is distinct from jsonb_build_object('action',p_action,'data',p_payload) then raise exception 'Request ID reused with different data';end if;
 if previous.result is not null then return previous.result;end if;
 if p_action='backfill_training_sets' then
  if jsonb_typeof(p_payload->'sets') is distinct from 'array' or jsonb_array_length(p_payload->'sets') not between 1 and 100 then raise exception '1-100 sets required';end if;
  sid=coalesce((p_payload->>'session_id')::uuid,gen_random_uuid());
  if p_payload->>'session_id' is null then
   if coalesce(p_payload->>'started_at','') !~ '(Z|[+-][0-9]{2}:[0-9]{2})$' or (p_payload->>'started_at')::timestamptz>now() then raise exception 'Actual past start time with timezone required';end if;
   insert into public.workout_sessions(id,user_id,status,started_at,finished_at,notes) values(sid,uid,'completed',(p_payload->>'started_at')::timestamptz,(p_payload->>'started_at')::timestamptz,left(coalesce(p_payload->>'title','补记训练'),1000));
  end if;
  select * into s from public.workout_sessions where id=sid and user_id=uid and deleted_batch is null and status='completed' for update;
  if not found then raise exception 'Completed training session not found';end if;
  for item in select * from jsonb_array_elements(p_payload->'sets') loop
   if coalesce(item->>'completed_at','') !~ '(Z|[+-][0-9]{2}:[0-9]{2})$' or (item->>'completed_at')::timestamptz<s.started_at then raise exception 'Actual set time must include timezone and be after session start';end if;
   if coalesce((item->>'amount')::int,0) not between 1 and 1000 then raise exception 'Amount must be 1-1000';end if;
   output_result=public.edit_training_record_scoped('add_set',item||jsonb_build_object('session_id',sid,'id',gen_random_uuid()),p_token);
   ids=ids||jsonb_build_array(output_result->>'id');
  end loop;
  update public.workout_sessions set finished_at=greatest(finished_at,(select max((v->>'completed_at')::timestamptz) from jsonb_array_elements(p_payload->'sets') v)) where id=sid;
  output_result=jsonb_build_object('session_id',sid,'inserted',jsonb_array_length(ids),'set_ids',ids);
 elsif p_action in ('update_training_set','delete_training_set','delete_training_session','undo_training_deletion') then
  action=case p_action when 'update_training_set' then 'update_set' when 'delete_training_set' then 'delete_set' when 'delete_training_session' then 'delete_session' else 'undo' end;
  data=p_payload-'request_id'-'confirmed';
  if action='update_set' and (coalesce((data->>'amount')::int,0) not between 1 and 1000 or coalesce(data->>'completed_at','') !~ '(Z|[+-][0-9]{2}:[0-9]{2})$') then raise exception 'Valid amount and timestamp required';end if;
  output_result=coalesce(public.edit_training_record_scoped(action,data,p_token),'{}');
 else raise exception 'Unsupported record action';end if;
  update public.record_requests r set result=output_result where r.user_id=uid and r.request_id=request;
 return output_result;
end $$;
revoke all on function public.agent_training_records(text,text,jsonb) from public;
grant execute on function public.agent_training_records(text,text,jsonb) to anon,authenticated;
commit;

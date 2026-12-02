begin;
create table if not exists public.activities (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 activity_type text not null check(activity_type in ('swimming','running','cycling','walking','rowing','elliptical','other')),
 started_at timestamptz not null,
 duration_sec int not null check(duration_sec between 1 and 604800),
 distance_m numeric check(distance_m between 0 and 1000000),
 active_energy_kcal numeric check(active_energy_kcal between 0 and 100000),
 avg_heart_rate int check(avg_heart_rate between 20 and 250),
 rpe numeric check(rpe between 1 and 10),
 source text not null check(source in ('apple_health','user_reported','other')),
 source_record_id text check(length(source_record_id) between 1 and 200),
 source_detail text not null default '' check(length(source_detail)<=500),
 notes text not null default '' check(length(notes)<=2000),
 imported_at timestamptz not null default now(),
 unique(user_id,source,source_record_id),
 unique(user_id,source,activity_type,started_at,duration_sec)
);
create index if not exists activities_user_time on public.activities(user_id,started_at desc,id);
alter table public.activities enable row level security;
revoke all on public.activities from anon,authenticated;
grant select on public.activities to authenticated;
drop policy if exists activities_read_owner on public.activities;
create policy activities_read_owner on public.activities for select to authenticated using(auth.uid()=user_id);

create or replace function public.fitness_activities(p_token text,p_action text,p_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path=public,extensions as $$
declare owner_id uuid; item jsonb; row_id uuid; saved_ids jsonb='[]'; skipped int=0; total int; result jsonb;
begin
 select user_id into owner_id from public.fitness_agent_tokens where token_hash=encode(digest(p_token,'sha256'),'hex') and expires_at>now();
 if owner_id is null then raise exception 'Connection expired or revoked'; end if;
 if p_action='list_activity_records' then
  if coalesce((p_payload->>'limit')::int,50) not between 1 and 100 or coalesce((p_payload->>'offset')::int,0)<0 then raise exception 'Invalid pagination'; end if;
  select count(*) into total from public.activities where user_id=owner_id and
   (p_payload->>'from' is null or started_at >= (p_payload->>'from')::timestamptz) and
   (p_payload->>'to' is null or started_at < (p_payload->>'to')::timestamptz);
  select coalesce(jsonb_agg(a),'[]') into result from (select * from public.activities where user_id=owner_id and
   (p_payload->>'from' is null or started_at >= (p_payload->>'from')::timestamptz) and
   (p_payload->>'to' is null or started_at < (p_payload->>'to')::timestamptz)
   order by started_at desc,id limit coalesce((p_payload->>'limit')::int,50) offset coalesce((p_payload->>'offset')::int,0)) a;
  return jsonb_build_object('records',result,'total',total,'offset',coalesce((p_payload->>'offset')::int,0));
 elsif p_action='import_activity_records' then
  if p_payload->'confirmed' is distinct from 'true'::jsonb then raise exception 'User confirmation required'; end if;
  if jsonb_typeof(p_payload->'records') is distinct from 'array' then raise exception 'Records array required'; end if;
  if jsonb_array_length(p_payload->'records') not between 1 and 100 then raise exception 'Import 1-100 records at a time'; end if;
  for item in select * from jsonb_array_elements(p_payload->'records') loop
   if coalesce(item->>'started_at','') !~ '(Z|[+-][0-9]{2}:[0-9]{2})$' then raise exception 'Explicit timezone required'; end if;
   if (item->>'started_at')::timestamptz>now()+interval '10 minutes' then raise exception 'Cannot import future activity'; end if;
   insert into public.activities(user_id,activity_type,started_at,duration_sec,distance_m,active_energy_kcal,avg_heart_rate,rpe,source,source_record_id,source_detail,notes)
   values(owner_id,item->>'activity_type',(item->>'started_at')::timestamptz,(item->>'duration_sec')::int,
    (item->>'distance_m')::numeric,(item->>'active_energy_kcal')::numeric,(item->>'avg_heart_rate')::int,(item->>'rpe')::numeric,
    item->>'source',item->>'source_record_id',coalesce(item->>'source_detail',''),coalesce(item->>'notes',''))
   on conflict do nothing returning id into row_id;
   if row_id is null then skipped=skipped+1;else saved_ids=saved_ids||to_jsonb(row_id);end if;
  end loop;
  return jsonb_build_object('inserted',jsonb_array_length(saved_ids),'skipped_duplicates',skipped,'inserted_ids',saved_ids,'note','Duplicates are skipped, never overwritten. Missing metrics remain null.');
 else raise exception 'Unsupported activity action'; end if;
end $$;
revoke all on function public.fitness_activities(text,text,jsonb) from public;
grant execute on function public.fitness_activities(text,text,jsonb) to anon,authenticated;
commit;

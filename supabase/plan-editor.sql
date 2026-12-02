begin;
alter table public.workout_plans add column if not exists revision integer not null default 1;
create or replace function public.bump_plan_revision() returns trigger language plpgsql as $$
begin new.revision=old.revision+1; return new; end $$;
drop trigger if exists bump_plan_revision on public.workout_plans;
create trigger bump_plan_revision before update on public.workout_plans for each row execute function public.bump_plan_revision();
commit;

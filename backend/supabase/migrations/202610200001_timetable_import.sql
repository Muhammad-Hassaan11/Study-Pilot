-- Quota writes are service-only. Serialize per-user reservations, including midnight.
create table public.timetable_import_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  local_date date not null,
  attempts integer not null check (attempts between 0 and 3),
  updated_at timestamptz not null default now(),
  primary key (user_id, local_date)
);
alter table public.timetable_import_usage enable row level security;
revoke all on public.timetable_import_usage from anon, authenticated;

create or replace function public.reserve_timetable_import(actor uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare zone text; day date; used integer; reset_at timestamptz;
begin
  perform pg_advisory_xact_lock(hashtextextended(actor::text, 924));
  select study_timezone into zone from public.student_profiles where id=actor;
  if zone is null or not exists(select 1 from pg_timezone_names where name=zone) then
    raise exception 'Study timezone unavailable';
  end if;
  day := (now() at time zone zone)::date;
  reset_at := (day + 1)::timestamp at time zone zone;
  insert into public.timetable_import_usage(user_id,local_date,attempts)
    values(actor,day,1)
  on conflict (user_id,local_date) do update
    set attempts=timetable_import_usage.attempts+1, updated_at=now()
    where timetable_import_usage.attempts < 3
  returning attempts into used;
  return jsonb_build_object('allowed',used is not null,'used_today',coalesce(used,3),'daily_limit',3,'resets_at',reset_at);
end;
$$;
revoke all on function public.reserve_timetable_import(uuid) from public, anon, authenticated;
-- The hosted service role is available on Supabase; local test harnesses may omit it.
do $$ begin
  if exists(select 1 from pg_roles where rolname='service_role') then
    grant execute on function public.reserve_timetable_import(uuid) to service_role;
  end if;
end $$;

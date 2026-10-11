-- Shared by mobile and web. Apply to the one StudyPilot Supabase project.
begin;
create table if not exists public.student_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80),
  university text not null default '' check (char_length(university) <= 160),
  study_timezone text not null default 'UTC',
  appearance text not null default 'system' check (appearance in ('light','dark','system')),
  revision bigint not null default 0 check (revision >= 0),
  updated_at timestamptz not null default now()
);
alter table public.student_profiles enable row level security;
revoke all on public.student_profiles from anon;
grant select, insert, update on public.student_profiles to authenticated;
create policy "Students read their own profile" on public.student_profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "Students create their own profile" on public.student_profiles
  for insert to authenticated with check ((select auth.uid()) = id);
create policy "Students update their own profile" on public.student_profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Invoker security deliberately preserves RLS. Anonymous Supabase users use authenticated role.
create or replace function public.save_student_profile(
  expected_revision bigint,
  profile_name text,
  profile_university text,
  profile_timezone text,
  profile_appearance text
) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare result public.student_profiles;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if length(trim(profile_name)) > 80 or length(trim(profile_university)) > 160 then
    raise exception 'Profile text exceeds the supported length' using errcode='22023';
  end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = profile_timezone) then
    raise exception 'Invalid timezone' using errcode='22023';
  end if;
  update public.student_profiles set display_name=trim(profile_name), university=trim(profile_university),
    study_timezone=profile_timezone, appearance=profile_appearance,
    revision=revision+1, updated_at=now()
    where id=auth.uid() and revision=expected_revision returning * into result;
  if not found then raise exception 'Profile changed; reload and review your draft' using errcode='40001'; end if;
  return to_jsonb(result);
end;
$$;
revoke all on function public.save_student_profile(bigint,text,text,text,text) from public;
grant execute on function public.save_student_profile(bigint,text,text,text,text) to authenticated;
commit;

-- Spec 032 Task 1: the role an account picked in Kaivo, its context, its interests, and whether it finished the first-run steps.
-- The role only shapes the app. No policy or function may read it to decide access.
-- Backwards compatible: older apps ignore the columns, and an omitted key keeps its stored value.
begin;
-- No "if not exists": running this twice must fail, not mark accounts created in between as onboarded.
alter table public.student_profiles
  add column role text check (role is null or role in ('student','teacher','professional')),
  add column role_context text check (role_context is null or char_length(role_context) <= 40),
  add column interests text[] not null default '{}'
    check (cardinality(interests) <= 30 and array_position(interests, null) is null and octet_length(array_to_string(interests, '')) <= 8000),
  add column onboarded_at timestamptz;
-- Everyone who already has an account skips the first-run steps. Their role stays null: they have not chosen one.
update public.student_profiles set onboarded_at = now();

-- Same signature as 202612110001, so save_student_profile and mobile_offline_sync pass the new keys on unchanged.
-- New keys: role, role_context, interests, and onboarded (only true; it sets the time once).
create or replace function public.restricted_save_student_profile(
  expected_revision bigint,
  profile_name text,
  profile_university text,
  profile_timezone text,
  profile_appearance text,
  profile_details jsonb default null
) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  result public.student_profiles;
  new_degree text; new_bio text; new_semester smallint;
  set_degree boolean := false; set_bio boolean := false; set_semester boolean := false;
  new_role text; new_context text; new_interests text[];
  set_context boolean := false; set_onboarded boolean := false;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if length(trim(profile_name)) > 80 or length(trim(profile_university)) > 160 then
    raise exception 'Profile text exceeds the supported length' using errcode='22023';
  end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = profile_timezone) then
    raise exception 'Invalid timezone' using errcode='22023';
  end if;
  if profile_details = 'null'::jsonb then profile_details := null; end if;
  if profile_details is not null then
    if jsonb_typeof(profile_details) is distinct from 'object' then
      raise exception 'Invalid profile details' using errcode='22023';
    end if;
    if profile_details ? 'degree' then
      set_degree := true;
      if jsonb_typeof(profile_details->'degree') not in ('string','null') then raise exception 'Invalid profile details' using errcode='22023'; end if;
      new_degree := nullif(trim(profile_details->>'degree'), '');
      if length(new_degree) > 80 then raise exception 'Profile text exceeds the supported length' using errcode='22023'; end if;
    end if;
    if profile_details ? 'bio' then
      set_bio := true;
      if jsonb_typeof(profile_details->'bio') not in ('string','null') then raise exception 'Invalid profile details' using errcode='22023'; end if;
      new_bio := nullif(trim(profile_details->>'bio'), '');
      if length(new_bio) > 80 then raise exception 'Profile text exceeds the supported length' using errcode='22023'; end if;
    end if;
    if profile_details ? 'semester' then
      set_semester := true;
      if jsonb_typeof(profile_details->'semester') not in ('number','null') then raise exception 'Invalid profile details' using errcode='22023'; end if;
      if jsonb_typeof(profile_details->'semester') = 'number' then
        if (profile_details->>'semester')::numeric <> trunc((profile_details->>'semester')::numeric)
           or (profile_details->>'semester')::numeric not between 1 and 12 then
          raise exception 'Semester must be 1-12' using errcode='22023';
        end if;
        new_semester := (profile_details->>'semester')::numeric::smallint;
      end if;
    end if;
    -- The role shapes the app's layout only. It can be changed but not cleared.
    if profile_details ? 'role' then
      new_role := profile_details->>'role';
      if jsonb_typeof(profile_details->'role') <> 'string' or new_role not in ('student','teacher','professional') then
        raise exception 'Invalid role' using errcode='22023';
      end if;
    end if;
    if profile_details ? 'role_context' then
      set_context := true;
      if jsonb_typeof(profile_details->'role_context') not in ('string','null') then raise exception 'Invalid profile details' using errcode='22023'; end if;
      new_context := nullif(trim(profile_details->>'role_context'), '');
      if length(new_context) > 40 then raise exception 'Profile text exceeds the supported length' using errcode='22023'; end if;
    end if;
    if profile_details ? 'interests' then
      if jsonb_typeof(profile_details->'interests') <> 'array' then raise exception 'Invalid interests' using errcode='22023'; end if;
      if jsonb_array_length(profile_details->'interests') > 30
         or exists (select 1 from jsonb_array_elements(profile_details->'interests') i
           where jsonb_typeof(i) <> 'string' or length(trim(i #>> '{}')) not between 1 and 40) then
        raise exception 'Invalid interests' using errcode='22023';
      end if;
      select coalesce(array_agg(trim(t.v) order by t.n), '{}') into new_interests
        from jsonb_array_elements_text(profile_details->'interests') with ordinality t(v,n);
    end if;
    if profile_details ? 'onboarded' then
      if profile_details->'onboarded' <> 'true'::jsonb then raise exception 'Invalid profile details' using errcode='22023'; end if;
      set_onboarded := true;
    end if;
  end if;
  update public.student_profiles set display_name=trim(profile_name), university=trim(profile_university),
    study_timezone=profile_timezone, appearance=profile_appearance,
    degree = case when set_degree then new_degree else degree end,
    bio = case when set_bio then new_bio else bio end,
    semester = case when set_semester then new_semester else semester end,
    role = coalesce(new_role, role),
    role_context = case when set_context then new_context else role_context end,
    interests = coalesce(new_interests, interests),
    onboarded_at = case when set_onboarded then coalesce(onboarded_at, now()) else onboarded_at end,
    revision=revision+1, updated_at=now()
    where id=auth.uid() and revision=expected_revision returning * into result;
  if not found then raise exception 'Profile changed; reload and review your draft' using errcode='40001'; end if;
  return to_jsonb(result);
end;
$$;
revoke all on function public.restricted_save_student_profile(bigint,text,text,text,text,jsonb) from public,anon,authenticated;
commit;

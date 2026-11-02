-- Profile photos and club images. A student's photo is their uploaded picture, or by default
-- their Google account photo. Others see it only when they share a live club or project room.
-- Club admins can set a club photo and cover. All files stay in private buckets and are read
-- through short-lived signed URLs from the edge functions.
begin;
alter table public.student_profiles add column photo_path text, add column use_google_photo boolean not null default true;
alter table public.mobile_clubs add column avatar_path text, add column cover_path text;

create function public.mobile_storage_size(bucket text,path text) returns bigint language plpgsql stable security definer set search_path='' as $$
declare result bigint;
begin
 if to_regclass('storage.objects') is null then return null; end if;
 execute 'select (metadata->>''size'')::bigint from storage.objects where bucket_id=$1 and name=$2' into result using bucket,path;
 return result;
end$$;
revoke all on function public.mobile_storage_size(text,text) from public,anon,authenticated;

-- The Google account photo, only if it is a Google-hosted https image.
create function public.mobile_google_photo(uid uuid) returns text language plpgsql stable security definer set search_path='' as $$
declare url text;
begin
 if not exists(select 1 from information_schema.columns where table_schema='auth' and table_name='users' and column_name='raw_user_meta_data') then return null; end if;
 execute 'select coalesce(raw_user_meta_data->>''avatar_url'',raw_user_meta_data->>''picture'') from auth.users where id=$1' into url using uid;
 if url ~* '^https://[a-z0-9.-]+\.googleusercontent\.com/[^[:space:]]+$' and length(url)<=1000 then return url; end if;
 return null;
end$$;
revoke all on function public.mobile_google_photo(uuid) from public,anon,authenticated;

-- Whether two students currently share a live club or project room.
create function public.mobile_shares_space(a uuid,b uuid) returns boolean language sql stable security definer set search_path='' as $$
 select a=b
  or exists(select 1 from public.mobile_club_members x join public.mobile_club_members y on y.club_id=x.club_id
    join public.mobile_clubs c on c.id=x.club_id and c.deleted_at is null where x.user_id=a and y.user_id=b)
  or exists(select 1 from public.mobile_room_members x join public.mobile_room_members y on y.room_id=x.room_id
    join public.mobile_rooms r on r.id=x.room_id and r.deleted_at is null where x.user_id=a and y.user_id=b) $$;
revoke all on function public.mobile_shares_space(uuid,uuid) from public,anon,authenticated;

create function public.mobile_profile_api(action text,args jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); me public.student_profiles; path text; size bigint; result jsonb:='{}'::jsonb; who uuid;
begin
 perform public.mobile_require_google();
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 select * into me from public.student_profiles where id=actor;
 if me.id is null then raise exception 'Create your profile first.' using errcode='22023'; end if;
 if action='me' then
  return jsonb_build_object('photoPath',me.photo_path,'useGoogle',me.use_google_photo,'googleUrl',public.mobile_google_photo(actor));
 elsif action='set-photo' then
  path:=args->>'path';
  if path is null or path !~ ('^'||actor::text||'/[0-9a-f-]{36}\.jpg$') then raise exception 'Upload the photo first.' using errcode='22023'; end if;
  size:=coalesce(public.mobile_storage_size('profile-photos',path),case when to_regclass('storage.objects') is null then (args->>'size')::bigint end);
  if size is null then raise exception 'The upload has not finished. Try again.' using errcode='22023'; end if;
  if size>2000000 then raise exception 'Choose a photo under 2 MB.' using errcode='22023'; end if;
  update public.student_profiles set photo_path=path where id=actor;
  return jsonb_build_object('photoPath',path,'replaced',me.photo_path);
 elsif action='remove-photo' then
  update public.student_profiles set photo_path=null where id=actor;
  return jsonb_build_object('photoPath',null,'replaced',me.photo_path);
 elsif action='use-google' then
  update public.student_profiles set use_google_photo=coalesce((args->>'on')::boolean,true) where id=actor;
  return jsonb_build_object('useGoogle',coalesce((args->>'on')::boolean,true));
 elsif action='photos' then
  if jsonb_typeof(args->'users') is distinct from 'array' or jsonb_array_length(args->'users')>100 then raise exception 'Ask for up to 100 photos.' using errcode='22023'; end if;
  for who in select distinct (u#>>'{}')::uuid from jsonb_array_elements(args->'users') u loop
   select * into me from public.student_profiles where id=who;
   result:=result||jsonb_build_object(who::text,case
    when me.id is null or not public.mobile_shares_space(actor,who) then null
    when me.photo_path is not null then jsonb_build_object('kind','custom','path',me.photo_path)
    when me.use_google_photo and public.mobile_google_photo(who) is not null then jsonb_build_object('kind','google','url',public.mobile_google_photo(who))
    else null end);
  end loop;
  return result;
 end if;
 raise exception 'Unsupported profile action.' using errcode='22023';
end$$;
revoke all on function public.mobile_profile_api(text,jsonb) from public,anon;
grant execute on function public.mobile_profile_api(text,jsonb) to authenticated;
-- The photo edge function asks whether a stored path is still someone's current photo.
do $$ begin if exists(select 1 from pg_roles where rolname='service_role') then
 grant select(id,photo_path) on public.student_profiles to service_role;
end if; end$$;

-- Club cards and profiles carry the club photo and cover.
create or replace function public.mobile_club_summary(club uuid,viewer uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',c.id,'name',c.name,'category',c.category,'description',c.description,'role',m.role,'muted',m.muted,
  'avatarPath',c.avatar_path,'coverPath',c.cover_path,
  'members',(select count(*) from public.mobile_club_members x where x.club_id=c.id),
  'unread',(select count(*) from public.mobile_club_messages g where g.club_id=c.id and g.at>m.last_read_at and g.author<>viewer and not g.hidden),
  'nextEvent',(select public.mobile_club_event_json(public.mobile_club_next_event(c.id),viewer)))
 from public.mobile_clubs c join public.mobile_club_members m on m.club_id=c.id and m.user_id=viewer
 where c.id=club and c.deleted_at is null $$;

-- set-image is handled here; everything else goes to the clubs core unchanged.
create or replace function public.mobile_clubs_api(action text,args jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
#variable_conflict use_variable
declare actor uuid; cid uuid; op uuid; payload jsonb; previous public.mobile_club_operations; club public.mobile_clubs; path text; size bigint; old text; result jsonb;
begin
 perform public.mobile_require_google();
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 if action<>'set-image' then return public.mobile_clubs_core(action,args); end if;
 actor:=auth.uid(); cid:=(args->>'club')::uuid; op:=(args->>'operation')::uuid;
 if op is null then raise exception 'Operation identity required.' using errcode='22023'; end if;
 payload:=jsonb_build_object('action',action,'args',args);
 select * into previous from public.mobile_club_operations o where o.actor=actor and o.operation=op;
 if found then
  if previous.payload<>payload then raise exception 'Retry changed. Start a new operation.' using errcode='22023'; end if;
  return previous.result;
 end if;
 select * into club from public.mobile_clubs where id=cid and deleted_at is null for update;
 if club.id is null or public.mobile_club_role(cid,actor) is null then raise exception 'Club unavailable or membership ended.' using errcode='42501'; end if;
 if public.mobile_club_role(cid,actor)='member' then raise exception 'Only club admins can do this.' using errcode='42501'; end if;
 if args->>'kind' not in ('avatar','cover') then raise exception 'Choose the club photo or cover.' using errcode='22023'; end if;
 path:=nullif(args->>'path','');
 if path is not null then
  if left(path,37)<>cid::text||'/' then raise exception 'Upload the image to this club first.' using errcode='22023'; end if;
  size:=coalesce(public.mobile_storage_size('club-media',path),case when to_regclass('storage.objects') is null then (args->>'size')::bigint end);
  if size is null then raise exception 'The upload has not finished. Try again.' using errcode='22023'; end if;
  if size>4000000 then raise exception 'Choose an image under 4 MB.' using errcode='22023'; end if;
 end if;
 if args->>'kind'='avatar' then old:=club.avatar_path; update public.mobile_clubs set avatar_path=path,revision=revision+1 where id=cid;
 else old:=club.cover_path; update public.mobile_clubs set cover_path=path,revision=revision+1 where id=cid; end if;
 result:=public.mobile_club_profile(cid,actor)||jsonb_build_object('replaced',old);
 insert into public.mobile_club_operations(actor,operation,payload,result) values(actor,op,payload,result);
 return result;
end$$;
revoke all on function public.mobile_clubs_api(text,jsonb) from public,anon;
grant execute on function public.mobile_clubs_api(text,jsonb) to authenticated;

do $$
begin
 if to_regclass('storage.buckets') is not null then
  insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values('profile-photos','profile-photos',false,2097152,array['image/jpeg']) on conflict(id) do nothing;
 end if;
end$$;
commit;

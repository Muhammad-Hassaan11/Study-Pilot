begin;
create table public.mobile_legacy_claims(id uuid primary key default gen_random_uuid(),source uuid references auth.users(id),secret_hash text unique not null,destination uuid references auth.users(id),expires timestamptz not null default now()+interval '1 hour',receipt jsonb);
alter table public.mobile_legacy_claims enable row level security;
revoke all on public.mobile_legacy_claims from public,anon,authenticated;
create function public.mobile_legacy_inventory() returns jsonb language plpgsql security definer set search_path='' as $$
declare student uuid:=auth.uid();secret text;inventory jsonb;
begin
 if student is null then raise exception 'The original session is required. Lost guest sessions cannot be recovered by email.' using errcode='28000';end if;
 if public.mobile_google_access() then raise exception 'This account already uses Google' using errcode='22023';end if;
 inventory:=jsonb_build_object('courses',coalesce((select jsonb_array_length(document->'courses') from public.mobile_academics where owner=student),0),'series',coalesce((select jsonb_array_length(document->'series') from public.mobile_planner where owner=student),0),'deadlines',coalesce((select jsonb_array_length(document->'deadlines') from public.mobile_planner where owner=student),0),'rooms',(select count(*) from public.mobile_room_members where user_id=student));
 secret:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
 insert into public.mobile_legacy_claims(source,secret_hash) values(student,encode(sha256(secret::bytea),'hex'));
 return jsonb_build_object('inventory',inventory,'claim',secret,'expires',now()+interval '1 hour');
end;$$;
revoke all on function public.mobile_legacy_inventory() from public;
grant execute on function public.mobile_legacy_inventory() to authenticated;

create function public.mobile_remap_json(value jsonb,mapping jsonb) returns jsonb language plpgsql immutable set search_path='' as $$
declare result jsonb;entry record;textvalue text;key text;
begin
 case jsonb_typeof(value)
 when 'string' then textvalue:=value#>>'{}';return coalesce(mapping->textvalue,value);
 when 'array' then select coalesce(jsonb_agg(public.mobile_remap_json(item,mapping)),'[]') into result from jsonb_array_elements(value) item;return result;
 when 'object' then result:='{}';for entry in select * from jsonb_each(value) loop key:=coalesce(mapping->>entry.key,case when mapping ? split_part(entry.key,':',1) then (mapping->>split_part(entry.key,':',1))||':'||split_part(entry.key,':',2) else entry.key end);result:=result||jsonb_build_object(key,public.mobile_remap_json(entry.value,mapping));end loop;return result;
 else return value;end case;
end;$$;
revoke all on function public.mobile_remap_json(jsonb,jsonb) from public,anon,authenticated;

create function public.mobile_import_legacy(claim text,preview_only boolean default true) returns jsonb language plpgsql security definer set search_path='' as $$
declare student uuid:=auth.uid();entry public.mobile_legacy_claims;source uuid;a jsonb;p jsonb;g jsonb;s jsonb;da jsonb;dp jsonb;dg jsonb;ds jsonb;mapping jsonb:='{}';item jsonb;ident text;result jsonb;room record;
begin
 perform public.mobile_require_google();
 select * into entry from public.mobile_legacy_claims where secret_hash=encode(sha256(claim::bytea),'hex') for update;
 if not found or (entry.destination is not null and entry.destination<>student) then raise exception 'Migration proof unavailable' using errcode='42501';end if;
 if entry.receipt is not null then return entry.receipt;end if;
 if entry.expires<now() then raise exception 'Migration proof expired. Reopen the original session to retry.' using errcode='22023';end if;
 source:=entry.source;
 if source=student then result:=jsonb_build_object('complete',true,'message','Google linked to the original identity. All relationships are preserved.');update public.mobile_legacy_claims set destination=student,receipt=result where id=entry.id;return result;end if;
 if public.mobile_google_user(source) then raise exception 'The source is now a Google account; automatic merging is not allowed' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(least(source::text,student::text),0));perform pg_advisory_xact_lock(hashtextextended(greatest(source::text,student::text),0));
 select document into a from public.mobile_academics where owner=source;
 select document into p from public.mobile_planner where owner=source;
 select document into g from public.mobile_grading where owner=source;
 select document into s from public.mobile_study where owner=source;
 result:=jsonb_build_object('courses',coalesce(jsonb_array_length(a->'courses'),0),'periods',coalesce(jsonb_array_length(a->'periods'),0),'series',coalesce(jsonb_array_length(p->'series'),0),'deadlines',coalesce(jsonb_array_length(p->'deadlines'),0),'rooms',(select count(*) from public.mobile_room_members where user_id=source),'studyCredits',coalesce(jsonb_array_length(s->'credits'),0),'message','Personal records receive new IDs. Original records stay recoverable. Active legacy Focus sessions end without credit.');
 if preview_only then return result;end if;
 mapping:=jsonb_build_object(source::text,student::text);
 for ident in select value->>'id' from jsonb_array_elements(coalesce(a->'periods','[]')||coalesce(a->'courses','[]')||coalesce(p->'series','[]')||coalesce(p->'deadlines','[]')||coalesce(g->'rules','[]')||coalesce(s->'sessions','[]')) loop mapping:=mapping||jsonb_build_object(ident,gen_random_uuid()::text);end loop;
 for ident in select value->>'setId' from jsonb_array_elements(coalesce(s->'sessions','[]')) loop if not mapping ? ident then mapping:=mapping||jsonb_build_object(ident,gen_random_uuid()::text);end if;end loop;
 a:=public.mobile_remap_json(a,mapping);p:=public.mobile_remap_json(p,mapping);g:=public.mobile_remap_json(g,mapping);s:=public.mobile_remap_json(s,mapping);
 select document into da from public.mobile_academics where owner=student for update;
 da:=coalesce(da,jsonb_build_object('owner',student,'revision',0,'courses','[]'::jsonb,'periods','[]'::jsonb,'receipts','{}'::jsonb));
 da:=da||jsonb_build_object('courses',(da->'courses')||coalesce(a->'courses','[]'),'periods',(da->'periods')||coalesce(a->'periods','[]'),'revision',(da->>'revision')::integer+1);
 insert into public.mobile_academics values(student,da,now()) on conflict(owner) do update set document=da,updated_at=now();
 select document into dp from public.mobile_planner where owner=student for update;
 dp:=coalesce(dp,jsonb_build_object('owner',student,'revision',0,'series','[]'::jsonb,'deadlines','[]'::jsonb,'attendance','{}'::jsonb,'receipts','{}'::jsonb));
 dp:=dp||jsonb_build_object('series',(dp->'series')||coalesce(p->'series','[]'),'deadlines',(dp->'deadlines')||coalesce(p->'deadlines','[]'),'attendance',coalesce(dp->'attendance','{}')||coalesce(p->'attendance','{}'),'revision',(dp->>'revision')::integer+1);
 insert into public.mobile_planner values(student,dp,now()) on conflict(owner) do update set document=dp,updated_at=now();
 if g is not null then
 select document into dg from public.mobile_grading where owner=student for update;
 dg:=coalesce(dg,jsonb_build_object('owner',student,'revision',0,'rules','[]'::jsonb,'courses','{}'::jsonb,'goals','{}'::jsonb,'defaultRule','','receipts','{}'::jsonb));
 dg:=dg||jsonb_build_object('rules',(dg->'rules')||(g->'rules'),'courses',(dg->'courses')||(g->'courses'),'goals',(dg->'goals')||(g->'goals'),'revision',(dg->>'revision')::integer+1);
 insert into public.mobile_grading values(student,dg,now()) on conflict(owner) do update set document=dg,updated_at=now();end if;
 if s is not null then
 select document into ds from public.mobile_study where owner=student for update;
 ds:=coalesce(ds,jsonb_build_object('owner',student,'sessions','[]'::jsonb,'credits','[]'::jsonb,'goal',100,'reminder',false,'preferenceRevision',0));
 s:=jsonb_set(s,'{sessions}',coalesce((select jsonb_agg(case when value->>'status' in ('running','paused') then value||jsonb_build_object('status','ended','finished',extract(epoch from now())*1000,'resumed',null,'expiry',null) else value end) from jsonb_array_elements(s->'sessions')),'[]'));
 ds:=ds||jsonb_build_object('sessions',(ds->'sessions')||(s->'sessions'),'credits',(ds->'credits')||(s->'credits'));
 insert into public.mobile_study values(student,ds,now()) on conflict(owner) do update set document=ds,updated_at=now();end if;
 for room in select r.id from public.mobile_rooms r join public.mobile_room_members m on m.room_id=r.id where m.user_id=source and r.deleted_at is null for update of r loop
 insert into public.mobile_room_members values(room.id,student) on conflict do nothing;
 update public.mobile_rooms set owner_user_id=student,revision=revision+1 where id=room.id and owner_user_id=source;
 update public.mobile_room_tasks set owner=student where room_id=room.id and owner=source;
 delete from public.mobile_room_members where room_id=room.id and user_id=source;
 end loop;
 result:=result||jsonb_build_object('complete',true,'receipt',entry.id);
 update public.mobile_legacy_claims set destination=student,receipt=result where id=entry.id;
 return result;
end;$$;
revoke all on function public.mobile_import_legacy(text,boolean) from public;
grant execute on function public.mobile_import_legacy(text,boolean) to authenticated;

-- Storage in this version is private PostgreSQL bytea, not external buckets.
-- Retain restricted reported evidence separately; remove all ordinary room content.
create table public.mobile_deleted_file_evidence(resource uuid primary key,room_id uuid not null,bytes bytea not null,filename text,media text,retained_at timestamptz not null default now());
alter table public.mobile_deleted_file_evidence enable row level security;
revoke all on public.mobile_deleted_file_evidence from public,anon,authenticated;
create function public.mobile_run_room_cleanup(batch integer default 20) returns integer language plpgsql security definer set search_path='' as $$
declare job record;n integer:=0;
begin
 for job in select * from public.mobile_room_cleanup where completed is null order by requested limit least(greatest(batch,1),100) for update skip locked loop
 begin
 update public.mobile_room_cleanup set attempts=attempts+1 where room_id=job.room_id;
 insert into public.mobile_deleted_file_evidence(resource,room_id,bytes,filename,media) select f.resource,r.room_id,f.bytes,r.filename,r.file_type from public.mobile_private_files f join public.mobile_room_resources r on r.id=f.resource where r.room_id=job.room_id and exists(select 1 from public.mobile_room_reports report where report.room_id=job.room_id and report.target=f.resource) on conflict do nothing;
 delete from public.mobile_private_files where resource in (select id from public.mobile_room_resources where room_id=job.room_id);
 update public.mobile_room_messages set resource_id=null where room_id=job.room_id;
 update public.mobile_room_resources set source=null where room_id=job.room_id;
 delete from public.mobile_room_alerts where event in (select id from public.mobile_room_reminders where room_id=job.room_id);
 delete from public.mobile_room_reminders where room_id=job.room_id;
 delete from public.mobile_room_resources where room_id=job.room_id;
 delete from public.mobile_room_messages where room_id=job.room_id;
 delete from public.mobile_room_tasks where room_id=job.room_id;
 delete from public.mobile_room_activity where room_id=job.room_id;
 delete from public.mobile_room_operations where room_id=job.room_id;
 delete from public.mobile_collaboration_operations where room_id=job.room_id;
 update public.mobile_rooms set name='Deleted room',subject='Deleted',invite_active=false where id=job.room_id;
 update public.mobile_room_cleanup set completed=now(),error=null where room_id=job.room_id;n:=n+1;
 exception when others then update public.mobile_room_cleanup set attempts=attempts+1,error=sqlstate where room_id=job.room_id;end;
 end loop;return n;
end;$$;
revoke all on function public.mobile_run_room_cleanup(integer) from public,anon,authenticated;
do $$ begin if exists(select 1 from pg_roles where rolname='service_role') then grant execute on function public.mobile_run_room_cleanup(integer) to service_role;grant select on public.mobile_room_cleanup,public.mobile_deleted_file_evidence to service_role;end if;
if exists(select 1 from pg_namespace where nspname='cron') then execute $q$select cron.schedule('studypilot-room-cleanup','*/5 * * * *','select public.mobile_run_room_cleanup(20)')$q$;end if;end;$$;
commit;

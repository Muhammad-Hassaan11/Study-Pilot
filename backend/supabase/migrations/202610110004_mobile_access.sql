begin;
create function public.mobile_google_user(student uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from auth.identities where user_id=student and provider='google');
$$;
revoke all on function public.mobile_google_user(uuid) from public,anon,authenticated;
create function public.mobile_google_access() returns boolean language sql stable security definer set search_path='' as $$ select public.mobile_google_user(auth.uid()); $$;
revoke all on function public.mobile_google_access() from public;
grant execute on function public.mobile_google_access() to authenticated;
create function public.mobile_require_google() returns void language plpgsql security definer set search_path='' as $$
begin if not public.mobile_google_access() then raise exception 'Google sign-in and an updated client are required. Legacy data remains available only through migration.' using errcode='28000';end if;end;$$;
revoke all on function public.mobile_require_google() from public,anon,authenticated;

-- Wrap the supported public API, including old-client endpoints, without exposing legacy bodies.
do $$
declare f record;args text;signature text;result text;callargs text;
begin
 for f in select p.* from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('save_student_profile','mutate_mobile_academics','mutate_mobile_planner','mutate_mobile_grading','mutate_mobile_study','mobile_rooms_api','mobile_collaboration_api','mobile_file_read','mobile_overview_rooms','mobile_controls_preview','mobile_controls_commit') loop
   args:=pg_get_function_arguments(f.oid);signature:=pg_get_function_identity_arguments(f.oid);result:=pg_get_function_result(f.oid);
   select coalesce(string_agg(format('$%s',i),','),'') into callargs from generate_series(1,f.pronargs) i;
   execute format('alter function public.%I(%s) rename to %I',f.proname,signature,'restricted_'||f.proname);
   execute format('revoke all on function public.%I(%s) from public,anon,authenticated','restricted_'||f.proname,signature);
   execute format('create function public.%I(%s) returns %s language plpgsql security definer set search_path='''' as $body$ begin perform public.mobile_require_google(); perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0)); return public.%I(%s);end;$body$',f.proname,args,result,'restricted_'||f.proname,callargs);
   execute format('revoke all on function public.%I(%s) from public,anon',f.proname,signature);
   execute format('grant execute on function public.%I(%s) to authenticated',f.proname,signature);
 end loop;
end;$$;
-- Archive and restore require the impact preview, including the restore
-- conflict check. Older Google clients cannot bypass it through this RPC.
create or replace function public.mutate_mobile_academics(change jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 perform public.mobile_require_google();
 if change->>'kind'='archive' then raise exception 'Update the app to review an archive or restore preview' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 return public.restricted_mutate_mobile_academics(change);
end;$$;
do $$ declare t text;begin
 foreach t in array array['student_profiles','mobile_academics','mobile_planner','mobile_grading','mobile_study'] loop
  execute format('create policy google_identity_required on public.%I as restrictive for all to authenticated using (public.mobile_google_access()) with check (public.mobile_google_access())',t);
 end loop;
end;$$;

-- Deletion is a terminal barrier even for clients that know the current document revision.
create function public.mobile_document_integrity() returns trigger language plpgsql security definer set search_path='' as $$
declare item jsonb;olditem jsonb;rows jsonb:='[]';
begin
 if tg_table_name='mobile_academics' then
   if exists(select 1 from jsonb_array_elements(new.document->'courses') c join public.mobile_deleted_targets d on d.owner=new.owner and d.target=c->>'id') then raise exception 'Deleted course cannot be recreated' using errcode='P0002';end if;
 elsif tg_table_name='mobile_planner' then
   if exists(select 1 from jsonb_array_elements((new.document->'series')||(new.document->'deadlines')) c join public.mobile_deleted_targets d on d.owner=new.owner and d.target=c->>'id') then raise exception 'Deleted planner target cannot be recreated' using errcode='P0002';end if;
   if tg_op='UPDATE' then
    for item in select value from jsonb_array_elements(new.document->'series') loop
     select value into olditem from jsonb_array_elements(old.document->'series') where value->>'id'=item->>'id';
     if olditem ? 'removedFrom' then item:=item||jsonb_build_object('removedFrom',least((olditem->>'removedFrom')::numeric,coalesce((item->>'removedFrom')::numeric,(olditem->>'removedFrom')::numeric)),'preservedDates',olditem->'preservedDates');end if;
     rows:=rows||jsonb_build_array(item);
    end loop;
    new.document:=jsonb_set(new.document,'{series}',rows);
   end if;
 elsif tg_table_name='mobile_study' then
   for item in select value from jsonb_array_elements(new.document->'sessions') loop
    if exists(select 1 from public.mobile_deleted_targets d where d.owner=new.owner and d.target=item->>'courseId') then item:=item||jsonb_build_object('courseId',null,'courseName',case when item->>'status' in ('running','paused') then 'General study' else 'Deleted course' end);end if;
    rows:=rows||jsonb_build_array(item);
   end loop;
   new.document:=jsonb_set(new.document,'{sessions}',rows);
 end if;
 return new;
end;$$;
create trigger course_integrity before insert or update on public.mobile_academics for each row execute function public.mobile_document_integrity();
create trigger planner_integrity before insert or update on public.mobile_planner for each row execute function public.mobile_document_integrity();
create trigger study_integrity before insert or update on public.mobile_study for each row execute function public.mobile_document_integrity();
revoke all on function public.mobile_document_integrity() from public,anon,authenticated;

create function public.mobile_room_owner_insert() returns trigger language plpgsql security definer set search_path='' as $$
begin new.owner_user_id:=new.created_by;return new;end;$$;
create trigger room_owner_insert before insert on public.mobile_rooms for each row execute function public.mobile_room_owner_insert();
revoke all on function public.mobile_room_owner_insert() from public,anon,authenticated;
alter function public.mobile_room_snapshot(uuid) rename to internal_room_snapshot;
create function public.mobile_room_snapshot(room_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if exists(select 1 from public.mobile_rooms where id=room_id and deleted_at is not null) then raise exception 'This room was deleted by its owner' using errcode='P0002';end if;
 result:=public.internal_room_snapshot(room_id);
 return result||(select jsonb_build_object('ownerUserId',owner_user_id,'revision',revision,'transfer',(select jsonb_build_object('recipient',t.recipient,'expires',t.expires) from public.mobile_room_transfers t where t.room_id=r.id and t.expires>now())) from public.mobile_rooms r where r.id=room_id);
end;$$;
revoke all on function public.mobile_room_snapshot(uuid),public.internal_room_snapshot(uuid) from public,anon,authenticated;

-- File service authorization is checked using the verified Auth user, never editable metadata.
alter function public.mobile_file_commit(uuid,jsonb,text,text) rename to internal_file_commit;
create function public.mobile_file_commit(actor_id uuid,args jsonb,bytes_hex text,media text) returns jsonb language plpgsql security definer set search_path='' as $$
begin if not public.mobile_google_user(actor_id) then raise exception 'Google sign-in required' using errcode='28000';end if;return public.internal_file_commit(actor_id,args,bytes_hex,media);end;$$;
revoke all on function public.mobile_file_commit(uuid,jsonb,text,text),public.internal_file_commit(uuid,jsonb,text,text) from public,anon,authenticated;
do $$ begin if exists(select 1 from pg_roles where rolname='service_role') then revoke all on function public.internal_file_commit(uuid,jsonb,text,text) from service_role;grant execute on function public.mobile_file_commit(uuid,jsonb,text,text) to service_role;end if;end;$$;

create function public.mobile_transfer_google_check() returns trigger language plpgsql security definer set search_path='' as $$
begin if not public.mobile_google_user(new.recipient) then raise exception 'Recipient must be a current Google member' using errcode='22023';end if;return new;end;$$;
create trigger transfer_google_check before insert or update on public.mobile_room_transfers for each row execute function public.mobile_transfer_google_check();
revoke all on function public.mobile_transfer_google_check() from public,anon,authenticated;
commit;

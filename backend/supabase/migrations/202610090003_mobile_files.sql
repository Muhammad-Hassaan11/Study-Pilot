begin;
alter table public.mobile_room_resources drop constraint mobile_room_resources_kind_check;
alter table public.mobile_room_resources add check(kind in ('note','link','file'));
alter table public.mobile_room_resources add column filename text;
alter table public.mobile_room_resources add column file_type text;
alter table public.mobile_room_resources add column file_size integer;
create table public.mobile_private_files (
 resource uuid primary key references public.mobile_room_resources(id), bytes bytea not null check(octet_length(bytes) between 1 and 10000000),
 digest text not null, operation uuid not null, actor uuid not null references auth.users(id)
);
alter table public.mobile_private_files enable row level security;
revoke all on public.mobile_private_files from public,anon,authenticated;
create function public.mobile_file_commit(actor_id uuid,args jsonb,bytes_hex text,media text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare rid uuid:=(args->>'room')::uuid; ident uuid:=(args->>'id')::uuid; content bytea:=decode(bytes_hex,'hex');
 item public.mobile_room_resources; stored public.mobile_private_files; hash text; result jsonb;
begin
 perform 1 from public.mobile_rooms where id=rid for update;
 perform 1 from public.mobile_room_members where room_id=rid and user_id=actor_id for share;
 if not found then raise exception 'Room unavailable or membership ended.' using errcode='42501'; end if;
 if not exists(select 1 from public.student_profiles where id=actor_id and length(btrim(display_name))>0) then raise exception 'Add your name before sharing.' using errcode='22023'; end if;
 if octet_length(content) not between 1 and 10000000 or media not in ('application/pdf','image/png','image/jpeg','image/webp','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.openxmlformats-officedocument.presentationml.presentation') then raise exception 'Unsupported file.' using errcode='22023'; end if;
 hash:=encode(sha256(content),'hex');
 select * into item from public.mobile_room_resources where id=ident;
 if found then
   if item.room_id<>rid or item.deleted_at is not null or item.hidden or item.kind<>'file' then raise exception 'Resource unavailable.' using errcode='P0002'; end if;
   select * into stored from public.mobile_private_files where resource=ident;
   if stored.actor=actor_id and stored.operation=(args->>'operation')::uuid then
     if stored.digest<>hash or item.filename<>args->>'filename' or item.title<>btrim(args->>'title') then raise exception 'Retry changed.' using errcode='22023'; end if;
     return to_jsonb(item);
   end if;
   if item.revision is distinct from (args->>'revision')::integer then raise exception 'File changed. Reload before replacing.' using errcode='40001'; end if;
 elsif (args->>'revision')::integer is distinct from 0 then raise exception 'Resource unavailable.' using errcode='P0002'; end if;
 insert into public.mobile_room_resources(id,room_id,kind,title,body,author,editor,filename,file_type,file_size)
 values(ident,rid,'file',btrim(args->>'title'),'',actor_id,actor_id,args->>'filename',media,octet_length(content))
 on conflict(id) do update set title=excluded.title,editor=actor_id,edited_at=clock_timestamp(),revision=mobile_room_resources.revision+1,
 filename=excluded.filename,file_type=excluded.file_type,file_size=excluded.file_size returning to_jsonb(mobile_room_resources.*) into result;
 insert into public.mobile_private_files values(ident,content,hash,(args->>'operation')::uuid,actor_id)
 on conflict(resource) do update set bytes=excluded.bytes,digest=excluded.digest,operation=excluded.operation,actor=excluded.actor;
 insert into public.mobile_room_activity(room_id,actor,action,title) values(rid,actor_id,case when item.id is null then 'Uploaded file' else 'Replaced file' end,args->>'title');
 return result;
end; $$;
revoke all on function public.mobile_file_commit(uuid,jsonb,text,text) from public,anon,authenticated;
do $$ begin if exists(select 1 from pg_roles where rolname='service_role') then grant execute on function public.mobile_file_commit(uuid,jsonb,text,text) to service_role;end if;end $$;
create function public.mobile_file_read(room_id uuid,resource_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 perform 1 from public.mobile_room_members m where m.room_id=$1 and m.user_id=auth.uid() for share;
 if auth.uid() is null or not found then raise exception 'Room unavailable or membership ended.' using errcode='42501'; end if;
 select jsonb_build_object('hex',encode(f.bytes,'hex'),'filename',r.filename,'type',r.file_type) into result
 from public.mobile_private_files f join public.mobile_room_resources r on r.id=f.resource
 where r.id=$2 and r.room_id=$1 and r.deleted_at is null and not r.hidden and r.file_size=octet_length(f.bytes);
 if result is null then raise exception 'File unavailable.' using errcode='P0002'; end if;
 return result;
end; $$;
revoke all on function public.mobile_file_read(uuid,uuid) from public,anon;
grant execute on function public.mobile_file_read(uuid,uuid) to authenticated;
commit;

begin;
create table public.mobile_room_owner_resolutions (
 id uuid primary key default gen_random_uuid(),
 room_id uuid not null references public.mobile_rooms(id),
 owner_user_id uuid not null references auth.users(id),
 evidence text not null,
 operator_role text not null,
 resolved_at timestamptz not null default now()
);
alter table public.mobile_room_owner_resolutions enable row level security;
revoke all on public.mobile_room_owner_resolutions from public,anon,authenticated;

create function public.mobile_unresolved_room_owners() returns jsonb
language sql security definer set search_path='' as $$
 select jsonb_build_object('count',count(*),'roomIds',coalesce(jsonb_agg(id order by id),'[]'::jsonb))
 from public.mobile_rooms where deleted_at is null and owner_user_id is null;
$$;
revoke all on function public.mobile_unresolved_room_owners() from public,anon,authenticated;

create function public.mobile_resolve_room_owner(room uuid,new_owner uuid,evidence text) returns jsonb
language plpgsql security definer set search_path='' as $$
#variable_conflict use_variable
declare original public.mobile_rooms;operator_name text:=coalesce(nullif(current_setting('request.jwt.claim.role',true),''),'database_operator');
begin
 if length(btrim(coalesce(evidence,'')))<20 or length(evidence)>2000 then raise exception 'Record 20-2000 characters of verified creation evidence' using errcode='22023';end if;
 select * into original from public.mobile_rooms where id=room for update;
 if not found or original.deleted_at is not null or original.owner_user_id is not null then raise exception 'Unresolved active room required' using errcode='22023';end if;
 if not exists(select 1 from public.mobile_room_members where room_id=room and user_id=new_owner) or not public.mobile_google_user(new_owner) then raise exception 'Verified Google member required' using errcode='22023';end if;
 update public.mobile_rooms set owner_user_id=new_owner,revision=revision+1 where id=room;
 insert into public.mobile_room_owner_resolutions(room_id,owner_user_id,evidence,operator_role) values(room,new_owner,btrim(evidence),operator_name);
 return jsonb_build_object('room',room,'owner',new_owner,'revision',original.revision+1);
end;$$;
revoke all on function public.mobile_resolve_room_owner(uuid,uuid,text) from public,anon,authenticated;
do $$ begin if exists(select 1 from pg_roles where rolname='service_role') then
 grant execute on function public.mobile_unresolved_room_owners() to service_role;
 grant execute on function public.mobile_resolve_room_owner(uuid,uuid,text) to service_role;
 grant select on public.mobile_room_owner_resolutions to service_role;
end if;end $$;
commit;

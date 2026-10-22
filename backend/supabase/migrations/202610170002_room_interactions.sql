begin;
create table public.mobile_message_reactions (
 message uuid not null references public.mobile_room_messages(id) on delete cascade,
 actor uuid not null references auth.users(id) on delete cascade,
 emoji text not null check(emoji in ('👍','❤️','😂','🎉','👏','✅','😮','😢')),
 primary key(message,actor,emoji)
);
alter table public.mobile_message_reactions enable row level security;
revoke all on public.mobile_message_reactions from public,anon,authenticated;
alter table public.mobile_room_reminders add column completed_at timestamptz;
alter table public.mobile_room_reminders add column assignees uuid[] not null default '{}';

create function public.mobile_room_details(action text,args jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
#variable_conflict use_variable
declare actor uuid:=auth.uid(); rid uuid:=(args->>'room')::uuid; ident uuid:=(args->>'id')::uuid;
 op uuid; old public.mobile_collaboration_operations; payload jsonb; result jsonb; selected uuid[];
begin
 perform public.mobile_require_google();
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform 1 from public.mobile_rooms where id=rid for update;
 if not found or not exists(select 1 from public.mobile_room_members where room_id=rid and user_id=actor) then
  raise exception 'Room unavailable or membership ended.' using errcode='42501';
 end if;
 if action='reactions' then
  select coalesce(jsonb_agg(to_jsonb(v)),'[]') into result from (
   select r.message,r.emoji,count(*)::integer count,bool_or(r.actor=actor) mine
   from public.mobile_message_reactions r join public.mobile_room_messages m on m.id=r.message
   where m.room_id=rid and not m.hidden and r.message in (select value::uuid from jsonb_array_elements_text(coalesce(args->'ids','[]')))
   group by r.message,r.emoji order by r.message,r.emoji
  ) v; return result;
 end if;
 if action not in ('react','pin-resource','save-reminder','reminder-status') then raise exception 'Unknown room action.' using errcode='22023';end if;
 op:=(args->>'operation')::uuid;
 if op is null then raise exception 'Operation identity required.' using errcode='22023';end if;
 payload:=jsonb_build_object('action',action,'args',args);
 select * into old from public.mobile_collaboration_operations o where o.actor=actor and o.operation=op;
 if found then
  if old.payload<>payload then raise exception 'Retry changed. Start a new operation.' using errcode='22023';end if;
  return old.result;
 end if;
 if action='react' then
  if not exists(select 1 from public.mobile_room_messages where id=ident and room_id=rid and not hidden) then raise exception 'Message unavailable.' using errcode='P0002';end if;
  if args->>'emoji' is null or args->>'emoji' not in ('👍','❤️','😂','🎉','👏','✅','😮','😢') or jsonb_typeof(args->'active') is distinct from 'boolean' then raise exception 'Choose a supported reaction.' using errcode='22023';end if;
  if (args->>'active')::boolean then
   insert into public.mobile_message_reactions values(ident,actor,args->>'emoji') on conflict do nothing;
  else delete from public.mobile_message_reactions where message=ident and mobile_message_reactions.actor=actor and emoji=args->>'emoji';end if;
  result:=jsonb_build_object('ok',true);
 elsif action='pin-resource' then
  if jsonb_typeof(args->'pinned') is distinct from 'boolean' then raise exception 'Choose a pin state.' using errcode='22023';end if;
  update public.mobile_room_resources r set pinned_by=case when (args->>'pinned')::boolean then actor else null end,
   pinned_at=case when (args->>'pinned')::boolean then clock_timestamp() else null end,revision=r.revision+1
   where r.id=ident and r.room_id=rid and r.deleted_at is null and not r.hidden and r.revision=(args->>'revision')::integer returning to_jsonb(r) into result;
  if result is null then raise exception 'Resource changed. Reload and try again.' using errcode='40001';end if;
 elsif action='save-reminder' then
  select coalesce(array_agg(distinct value::uuid),'{}') into selected from jsonb_array_elements_text(coalesce(args->'assignees','[]'));
  if exists(select 1 from unnest(selected) member where not exists(select 1 from public.mobile_room_members where room_id=rid and user_id=member)) then raise exception 'Choose current room members.' using errcode='22023';end if;
  -- Reuse the existing validation and revision checks with a separate receipt identity.
  result:=public.mobile_collaboration_api('reminder',args||jsonb_build_object('operation',gen_random_uuid()));
  update public.mobile_room_reminders r set assignees=selected,completed_at=null where r.id=ident returning to_jsonb(r) into result;
 elsif action='reminder-status' then
  if args->>'status' is null or args->>'status' not in ('active','cancelled','completed') then raise exception 'Choose a reminder status.' using errcode='22023';end if;
  update public.mobile_room_reminders r set cancelled=(args->>'status'<>'active'),completed_at=case when args->>'status'='completed' then clock_timestamp() else null end,
   revision=r.revision+1,editor=actor,edited_at=clock_timestamp()
   where r.id=ident and r.room_id=rid and r.revision=(args->>'revision')::integer returning to_jsonb(r) into result;
  if result is null then raise exception 'Reminder changed. Reload and try again.' using errcode='40001';end if;
 end if;
 insert into public.mobile_collaboration_operations values(actor,op,rid,payload,result);
 return result;
end;$$;
revoke all on function public.mobile_room_details(text,jsonb) from public,anon;
grant execute on function public.mobile_room_details(text,jsonb) to authenticated;

-- Preserve the access wrapper and restrict assigned alerts to their recipients.
create or replace function public.mobile_collaboration_api(action text,args jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 perform public.mobile_require_google();
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 result:=public.restricted_mobile_collaboration_api(action,args);
 if action in ('alerts','read-alert') then
  select coalesce(jsonb_agg(v),'[]') into result from jsonb_array_elements(result) v
  join public.mobile_room_reminders r on r.id=(v->>'id')::uuid
  where r.completed_at is null and (cardinality(r.assignees)=0 or auth.uid()=any(r.assignees));
 end if;
 return result;
end;$$;
commit;

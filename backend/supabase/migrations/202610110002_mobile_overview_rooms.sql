begin;
create function public.mobile_overview_rooms() returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
  if auth.uid() is null then raise exception 'Sign in to continue' using errcode='28000'; end if;
  select coalesce(jsonb_agg(public.mobile_room_snapshot(r.id)||jsonb_build_object(
    'lastActivity',greatest(
      coalesce((select extract(epoch from max(a.at))*1000 from public.mobile_room_activity a where a.room_id=r.id),0),
      coalesce((select extract(epoch from max(m.at))*1000 from public.mobile_room_messages m where m.room_id=r.id and not m.hidden),0),
      coalesce((select extract(epoch from max(e.edited_at))*1000 from public.mobile_room_reminders e where e.room_id=r.id),0)),
    'nextEvent',(select to_jsonb(e) from public.mobile_room_reminders e where e.room_id=r.id and not e.cancelled and e.kind='Practice session' and e.due>clock_timestamp()
      and (e.task_id is null or exists(select 1 from public.mobile_room_tasks t where t.id=e.task_id and t.deleted_at is null and t.status<>'Done')) order by e.due,e.id limit 1)
    ) order by r.id),'[]'::jsonb) into result from public.mobile_rooms r join public.mobile_room_members member on member.room_id=r.id where member.user_id=auth.uid();
  return result;
end;
$$;
revoke all on function public.mobile_overview_rooms() from public;
grant execute on function public.mobile_overview_rooms() to authenticated;
commit;

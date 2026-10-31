-- Realtime room signals. Broadcasts carry no room content: they only tell members to re-read
-- through the membership-checked RPCs. Realtime caches channel authorization per connection, so
-- a removed member can still see "changed" signals until their token refreshes, but never data.
begin;
create function public.mobile_room_signal_allowed(topic text) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare room uuid;
begin
 if topic is null or topic !~* '^mobile-room:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return false; end if;
 room:=substr(topic,13)::uuid;
 return coalesce(public.mobile_google_user(auth.uid()),false) and exists(
  select 1 from public.mobile_room_members m join public.mobile_rooms r on r.id=m.room_id
  where m.room_id=room and m.user_id=auth.uid() and r.deleted_at is null);
end;$$;
revoke all on function public.mobile_room_signal_allowed(text) from public,anon;
grant execute on function public.mobile_room_signal_allowed(text) to authenticated;

create function public.mobile_room_signal() returns trigger
language plpgsql security definer set search_path='' as $$
declare item jsonb; room uuid;
begin
 item:=to_jsonb(case when TG_OP='DELETE' then OLD else NEW end);
 if TG_TABLE_NAME='mobile_rooms' then room:=(item->>'id')::uuid;
 elsif TG_TABLE_NAME='mobile_message_reactions' then
  select m.room_id into room from public.mobile_room_messages m where m.id=(item->>'message')::uuid;
 else room:=(item->>'room_id')::uuid;
 end if;
 if room is not null then
  begin
   perform realtime.send(jsonb_build_object('kind',TG_TABLE_NAME),'changed','mobile-room:'||room::text,true);
  exception when others then
   -- A Realtime outage must never block a room write; clients still poll as a fallback.
   raise warning 'mobile room signal not sent: %',sqlerrm;
  end;
 end if;
 return null;
end;$$;
revoke all on function public.mobile_room_signal() from public,anon,authenticated;

create trigger mobile_room_signal after insert or update or delete on public.mobile_rooms for each row execute function public.mobile_room_signal();
create trigger mobile_room_signal after insert or update or delete on public.mobile_room_members for each row execute function public.mobile_room_signal();
create trigger mobile_room_signal after insert or update or delete on public.mobile_room_messages for each row execute function public.mobile_room_signal();
create trigger mobile_room_signal after insert or update or delete on public.mobile_message_reactions for each row execute function public.mobile_room_signal();
create trigger mobile_room_signal after insert or update or delete on public.mobile_room_resources for each row execute function public.mobile_room_signal();
create trigger mobile_room_signal after insert or update or delete on public.mobile_room_reminders for each row execute function public.mobile_room_signal();
create trigger mobile_room_signal after insert or update or delete on public.mobile_room_tasks for each row execute function public.mobile_room_signal();

-- Receive-only: there is no insert policy, so clients cannot broadcast on room topics.
-- Skipped where the realtime schema is absent (local PGlite tests).
do $$
begin
 if to_regclass('realtime.messages') is not null then
  execute $policy$create policy "mobile room members receive room signals" on realtime.messages
   for select to authenticated
   using (realtime.messages.extension='broadcast' and public.mobile_room_signal_allowed((select realtime.topic())))$policy$;
 end if;
end$$;
commit;

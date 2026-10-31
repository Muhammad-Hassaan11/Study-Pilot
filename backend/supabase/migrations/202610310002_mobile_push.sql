-- Push notifications for room messages while the app is closed. Pushes carry generic copy only:
-- no room name or message text reaches the lock screen or Expo/FCM.
begin;
do $$
begin
 if exists(select 1 from pg_available_extensions where name='pg_net') then
  create schema if not exists extensions;
  create extension if not exists pg_net with schema extensions;
 end if;
end$$;

create table public.mobile_push_tokens (
 token text primary key check(token ~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]+\]$'),
 owner uuid not null references auth.users(id) on delete cascade,
 platform text not null check(platform in ('android','ios')),
 updated_at timestamptz not null default now()
);
create index mobile_push_tokens_owner on public.mobile_push_tokens(owner);
alter table public.mobile_push_tokens enable row level security;
revoke all on public.mobile_push_tokens from public,anon,authenticated;

-- A token identifies a device, so registering moves it to whoever is signed in there now.
create function public.mobile_push_api(action text,token text,platform text default 'android') returns void
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Sign in to continue.' using errcode='28000'; end if;
 perform public.mobile_require_google();
 if action='register' then
  insert into public.mobile_push_tokens(token,owner,platform) values(token,auth.uid(),platform)
  on conflict on constraint mobile_push_tokens_pkey do update set owner=excluded.owner,platform=excluded.platform,updated_at=now();
 elsif action='unregister' then
  delete from public.mobile_push_tokens t where t.token=mobile_push_api.token and t.owner=auth.uid();
 else raise exception 'Unsupported push action.' using errcode='22023';
 end if;
end;$$;
revoke all on function public.mobile_push_api(text,text,text) from public,anon;
grant execute on function public.mobile_push_api(text,text,text) to authenticated;

create function public.mobile_room_message_push() returns trigger
language plpgsql security definer set search_path='' as $$
declare batch jsonb;
begin
 if NEW.hidden or to_regnamespace('net') is null then return null; end if;
 for batch in
  select jsonb_agg(jsonb_build_object('to',token,'title','StudyPilot','body','New message in a project room',
    'sound','default','priority','high','channelId','room-messages','data',jsonb_build_object('type','room-message','room',NEW.room_id)))
  from (select t.token,(row_number() over (order by t.token)-1)/100 as chunk
        from public.mobile_push_tokens t
        join public.mobile_room_members m on m.user_id=t.owner and m.room_id=NEW.room_id
        join public.mobile_rooms r on r.id=NEW.room_id and r.deleted_at is null
        where t.owner<>NEW.author and public.mobile_google_user(t.owner)) recipients
  group by chunk
 loop
  begin
   -- pg_net sends after commit and never waits on Expo.
   perform net.http_post(url:='https://exp.host/--/api/v2/push/send',body:=batch,
    headers:='{"Content-Type":"application/json","Accept":"application/json"}'::jsonb);
  exception when others then raise warning 'room message push not queued: %',sqlerrm;
  end;
 end loop;
 return null;
end;$$;
revoke all on function public.mobile_room_message_push() from public,anon,authenticated;
create trigger mobile_room_message_push after insert on public.mobile_room_messages for each row execute function public.mobile_room_message_push();
commit;

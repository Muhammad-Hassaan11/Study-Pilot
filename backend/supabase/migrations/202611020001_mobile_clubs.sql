-- Hobby clubs. Like project rooms, every table is private and reached only through the
-- membership-checked mobile_clubs_api RPC. Clubs add roles (owner/admin/member), events with
-- RSVP, polls, showcase posts and files stored in the private club-media bucket.
begin;
create table public.mobile_clubs (
 id uuid primary key,
 name text not null check(length(btrim(name)) between 1 and 60),
 category text not null check(category in ('music','sports','photography','art','reading','coding','other')),
 description text not null default '' check(length(description)<=160),
 rules text not null default '' check(length(rules)<=2000),
 invite text not null unique default (replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','')),
 invite_active boolean not null default true,
 owner_user_id uuid not null references auth.users(id),
 pinned_text text check(pinned_text is null or length(btrim(pinned_text)) between 1 and 300),
 pinned_by uuid references auth.users(id),
 pinned_at timestamptz,
 revision integer not null default 1,
 created_at timestamptz not null default now(),
 deleted_at timestamptz
);
create table public.mobile_club_members (
 club_id uuid not null references public.mobile_clubs(id),
 user_id uuid not null references auth.users(id),
 role text not null default 'member' check(role in ('owner','admin','member')),
 muted boolean not null default false,
 joined_at timestamptz not null default clock_timestamp(),
 last_read_at timestamptz not null default clock_timestamp(),
 primary key(club_id,user_id)
);
create index mobile_club_members_user on public.mobile_club_members(user_id);
create table public.mobile_club_events (
 id uuid primary key,
 club_id uuid not null references public.mobile_clubs(id),
 title text not null check(length(btrim(title)) between 1 and 100),
 starts_at timestamptz not null,
 ends_at timestamptz not null,
 timezone text not null,
 place text not null default '' check(length(place)<=120),
 notes text not null default '' check(length(notes)<=1000),
 created_by uuid not null references auth.users(id),
 revision integer not null default 1,
 cancelled boolean not null default false,
 created_at timestamptz not null default clock_timestamp(),
 check(ends_at>starts_at and ends_at<=starts_at+interval '24 hours')
);
create index mobile_club_events_club on public.mobile_club_events(club_id,starts_at);
create table public.mobile_club_rsvps (
 event_id uuid not null references public.mobile_club_events(id),
 user_id uuid not null references auth.users(id),
 status text not null check(status in ('going','maybe','cant')),
 at timestamptz not null default clock_timestamp(),
 primary key(event_id,user_id)
);
create table public.mobile_club_messages (
 id uuid primary key,
 club_id uuid not null references public.mobile_clubs(id),
 author uuid not null references auth.users(id),
 kind text not null default 'text' check(kind in ('text','poll','event')),
 body text not null check(length(btrim(body)) between 1 and 4000),
 poll_options jsonb,
 event_id uuid references public.mobile_club_events(id),
 hidden boolean not null default false,
 at timestamptz not null default clock_timestamp(),
 check((kind='poll')=(poll_options is not null)),
 check((kind='event')=(event_id is not null))
);
create index mobile_club_messages_club on public.mobile_club_messages(club_id,at desc,id desc);
create table public.mobile_club_message_reactions (
 message uuid not null references public.mobile_club_messages(id),
 actor uuid not null references auth.users(id),
 emoji text not null check(emoji in ('👍','❤️','😂','🎉','👏','✅','😮','😢')),
 primary key(message,actor,emoji)
);
create table public.mobile_club_poll_votes (
 message uuid not null references public.mobile_club_messages(id),
 actor uuid not null references auth.users(id),
 option integer not null check(option between 0 and 5),
 primary key(message,actor)
);
create table public.mobile_club_challenges (
 id uuid primary key,
 club_id uuid not null references public.mobile_clubs(id),
 title text not null check(length(btrim(title)) between 1 and 100),
 description text not null default '' check(length(description)<=500),
 ends_at timestamptz not null,
 created_by uuid not null references auth.users(id),
 cancelled boolean not null default false,
 created_at timestamptz not null default clock_timestamp()
);
create index mobile_club_challenges_club on public.mobile_club_challenges(club_id,ends_at desc);
create table public.mobile_club_posts (
 id uuid primary key,
 club_id uuid not null references public.mobile_clubs(id),
 author uuid not null references auth.users(id),
 title text not null check(length(btrim(title)) between 1 and 80),
 caption text not null default '' check(length(caption)<=500),
 media_kind text not null check(media_kind in ('photo','video','text')),
 media_path text,
 thumb_path text,
 width integer,
 height integer,
 duration_s numeric,
 size bigint,
 challenge_id uuid references public.mobile_club_challenges(id),
 hidden boolean not null default false,
 deleted_at timestamptz,
 at timestamptz not null default clock_timestamp(),
 check((media_kind='text')=(media_path is null))
);
create index mobile_club_posts_club on public.mobile_club_posts(club_id,at desc,id desc);
create table public.mobile_club_post_likes (
 post uuid not null references public.mobile_club_posts(id),
 actor uuid not null references auth.users(id),
 primary key(post,actor)
);
create table public.mobile_club_files (
 id uuid primary key,
 club_id uuid not null references public.mobile_clubs(id),
 title text not null check(length(btrim(title)) between 1 and 120),
 filename text not null check(length(filename) between 1 and 200),
 file_type text not null,
 size bigint not null check(size between 1 and 10000000),
 path text not null unique,
 uploaded_by uuid not null references auth.users(id),
 hidden boolean not null default false,
 deleted_at timestamptz,
 at timestamptz not null default clock_timestamp()
);
create table public.mobile_club_reports (
 id uuid primary key,
 club_id uuid not null references public.mobile_clubs(id),
 reporter uuid not null references auth.users(id),
 target_kind text not null check(target_kind in ('message','post','file')),
 target uuid not null,
 reason text not null check(reason in ('Harassment','Spam','Threat','Self-harm','Illegal content','Other')),
 detail text not null check(length(btrim(detail)) between 1 and 4000),
 snapshot jsonb not null,
 at timestamptz not null default clock_timestamp(),
 status text not null default 'pending' check(status in ('pending','dismissed','removed')),
 unique(reporter,target_kind,target)
);
create table public.mobile_club_operations (
 actor uuid not null references auth.users(id),
 operation uuid not null,
 payload jsonb not null,
 result jsonb not null,
 primary key(actor,operation)
);
do $$ declare t text; begin
 foreach t in array array['mobile_clubs','mobile_club_members','mobile_club_events','mobile_club_rsvps','mobile_club_messages',
  'mobile_club_message_reactions','mobile_club_poll_votes','mobile_club_challenges','mobile_club_posts','mobile_club_post_likes',
  'mobile_club_files','mobile_club_reports','mobile_club_operations'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
 end loop;
end$$;

create function public.mobile_club_ms(value timestamptz) returns bigint language sql immutable set search_path='' as $$
 select case when value is null then null else floor(extract(epoch from value)*1000)::bigint end $$;
revoke all on function public.mobile_club_ms(timestamptz) from public,anon,authenticated;

-- Role of a user in a live club, or null.
create function public.mobile_club_role(club uuid,who uuid) returns text language sql stable security definer set search_path='' as $$
 select m.role from public.mobile_club_members m join public.mobile_clubs c on c.id=m.club_id
 where m.club_id=club and m.user_id=who and c.deleted_at is null $$;
revoke all on function public.mobile_club_role(uuid,uuid) from public,anon,authenticated;

create function public.mobile_club_event_json(eid uuid,viewer uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',e.id,'club',e.club_id,'title',e.title,'startsAt',public.mobile_club_ms(e.starts_at),'endsAt',public.mobile_club_ms(e.ends_at),
  'timezone',e.timezone,'place',e.place,'notes',e.notes,'revision',e.revision,'cancelled',e.cancelled,
  'going',(select count(*) from public.mobile_club_rsvps r where r.event_id=e.id and r.status='going'),
  'maybe',(select count(*) from public.mobile_club_rsvps r where r.event_id=e.id and r.status='maybe'),
  'cant',(select count(*) from public.mobile_club_rsvps r where r.event_id=e.id and r.status='cant'),
  'mine',(select r.status from public.mobile_club_rsvps r where r.event_id=e.id and r.user_id=viewer),
  'goingNames',coalesce((select jsonb_agg(p.display_name order by r.at) from public.mobile_club_rsvps r join public.student_profiles p on p.id=r.user_id
    where r.event_id=e.id and r.status='going'),'[]'::jsonb))
 from public.mobile_club_events e where e.id=eid $$;
revoke all on function public.mobile_club_event_json(uuid,uuid) from public,anon,authenticated;

create function public.mobile_club_next_event(club uuid) returns uuid language sql stable security definer set search_path='' as $$
 select e.id from public.mobile_club_events e where e.club_id=club and not e.cancelled and e.ends_at>clock_timestamp()
 order by e.starts_at,e.id limit 1 $$;
revoke all on function public.mobile_club_next_event(uuid) from public,anon,authenticated;

-- The card shown in the clubs list.
create function public.mobile_club_summary(club uuid,viewer uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',c.id,'name',c.name,'category',c.category,'description',c.description,'role',m.role,'muted',m.muted,
  'members',(select count(*) from public.mobile_club_members x where x.club_id=c.id),
  'unread',(select count(*) from public.mobile_club_messages g where g.club_id=c.id and g.at>m.last_read_at and g.author<>viewer and not g.hidden),
  'nextEvent',(select public.mobile_club_event_json(public.mobile_club_next_event(c.id),viewer)))
 from public.mobile_clubs c join public.mobile_club_members m on m.club_id=c.id and m.user_id=viewer
 where c.id=club and c.deleted_at is null $$;
revoke all on function public.mobile_club_summary(uuid,uuid) from public,anon,authenticated;

-- The full club profile for a member.
create function public.mobile_club_profile(club uuid,viewer uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select public.mobile_club_summary(c.id,viewer)||jsonb_build_object('rules',c.rules,'revision',c.revision,'ownerUserId',c.owner_user_id,
  'pinned',case when c.pinned_text is null then null else jsonb_build_object('text',c.pinned_text,'at',public.mobile_club_ms(c.pinned_at),
    'by',(select p.display_name from public.student_profiles p where p.id=c.pinned_by)) end,
  'memberList',coalesce((select jsonb_agg(jsonb_build_object('id',m.user_id,'name',p.display_name,'role',m.role)
    order by case m.role when 'owner' then 0 when 'admin' then 1 else 2 end,p.display_name,m.user_id)
    from public.mobile_club_members m join public.student_profiles p on p.id=m.user_id where m.club_id=c.id),'[]'::jsonb),
  'shared',(select count(*) from public.mobile_club_posts x where x.club_id=c.id and x.deleted_at is null and not x.hidden),
  'events',(select count(*) from public.mobile_club_events x where x.club_id=c.id and not x.cancelled),
  'files',(select count(*) from public.mobile_club_files x where x.club_id=c.id and x.deleted_at is null and not x.hidden),
  'challenge',(select jsonb_build_object('id',h.id,'title',h.title,'description',h.description,'endsAt',public.mobile_club_ms(h.ends_at),
    'entries',(select count(*) from public.mobile_club_posts x where x.challenge_id=h.id and x.deleted_at is null and not x.hidden),
    'joined',exists(select 1 from public.mobile_club_posts x where x.challenge_id=h.id and x.author=viewer and x.deleted_at is null))
    from public.mobile_club_challenges h where h.club_id=c.id and not h.cancelled and h.ends_at>clock_timestamp() order by h.ends_at limit 1))
 from public.mobile_clubs c where c.id=club and c.deleted_at is null $$;
revoke all on function public.mobile_club_profile(uuid,uuid) from public,anon,authenticated;

create function public.mobile_club_message_json(message_id uuid,viewer uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',g.id,'club',g.club_id,'author',g.author,'authorName',coalesce(p.display_name,'Former member'),'kind',g.kind,
  'body',case when g.hidden then '' else g.body end,'hidden',g.hidden,'at',public.mobile_club_ms(g.at),'cursor',to_jsonb(g.at),
  'poll',case when g.kind<>'poll' or g.hidden then null else jsonb_build_object('options',g.poll_options,
    'counts',(select jsonb_agg((select count(*) from public.mobile_club_poll_votes v where v.message=g.id and v.option=o.i-1) order by o.i)
      from jsonb_array_elements(g.poll_options) with ordinality o(value,i)),
    'mine',(select v.option from public.mobile_club_poll_votes v where v.message=g.id and v.actor=viewer)) end,
  'event',case when g.event_id is null then null else public.mobile_club_event_json(g.event_id,viewer) end,
  'reactions',coalesce((select jsonb_agg(jsonb_build_object('emoji',r.emoji,'count',r.count,'mine',r.mine) order by r.emoji)
    from (select x.emoji,count(*)::integer count,bool_or(x.actor=viewer) mine from public.mobile_club_message_reactions x where x.message=g.id group by x.emoji) r),'[]'::jsonb))
 from public.mobile_club_messages g left join public.student_profiles p on p.id=g.author where g.id=message_id $$;
revoke all on function public.mobile_club_message_json(uuid,uuid) from public,anon,authenticated;

create function public.mobile_club_post_json(post_id uuid,viewer uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',x.id,'club',x.club_id,'author',x.author,'authorName',coalesce(p.display_name,'Former member'),'title',x.title,
  'caption',x.caption,'mediaKind',x.media_kind,'mediaPath',x.media_path,'thumbPath',x.thumb_path,'width',x.width,'height',x.height,
  'durationS',x.duration_s,'challenge',x.challenge_id,'at',public.mobile_club_ms(x.at),'cursor',to_jsonb(x.at),
  'likes',(select count(*) from public.mobile_club_post_likes l where l.post=x.id),
  'liked',exists(select 1 from public.mobile_club_post_likes l where l.post=x.id and l.actor=viewer))
 from public.mobile_club_posts x left join public.student_profiles p on p.id=x.author where x.id=post_id $$;
revoke all on function public.mobile_club_post_json(uuid,uuid) from public,anon,authenticated;

-- Size of an uploaded object in the private bucket, or null if it was never uploaded.
-- The storage schema is absent in local PGlite tests unless stubbed.
create function public.mobile_club_object_size(path text) returns bigint language plpgsql stable security definer set search_path='' as $$
declare result bigint;
begin
 if to_regclass('storage.objects') is null then return null; end if;
 execute 'select (metadata->>''size'')::bigint from storage.objects where bucket_id=''club-media'' and name=$1' into result using path;
 return result;
end$$;
revoke all on function public.mobile_club_object_size(text) from public,anon,authenticated;

create function public.mobile_clubs_core(action text,args jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
#variable_conflict use_variable
declare
 actor uuid:=auth.uid(); cid uuid; my_role text; op uuid; payload jsonb; result jsonb; previous public.mobile_club_operations;
 club public.mobile_clubs; target_role text; target_id uuid; ev public.mobile_club_events; post public.mobile_club_posts;
 starts timestamptz; ends timestamptz; zone text; path text; obj_size bigint; kind text; snapshot jsonb;
 report public.mobile_club_reports; config public.mobile_operator_config; options jsonb; members_count integer;
begin
 if actor is null then raise exception 'Sign in to continue.' using errcode='28000'; end if;
 if action='list' then
  select coalesce(jsonb_agg(public.mobile_club_summary(c.id,actor) order by c.name,c.id),'[]'::jsonb) into result
   from public.mobile_club_members m join public.mobile_clubs c on c.id=m.club_id where m.user_id=actor and c.deleted_at is null;
  return result;
 end if;
 if action='preview' then
  select * into club from public.mobile_clubs where invite=args->>'token' and invite_active and deleted_at is null;
  if not found then raise exception 'This invite is invalid or no longer active.' using errcode='22023'; end if;
  select count(*) into members_count from public.mobile_club_members where club_id=club.id;
  return jsonb_build_object('id',club.id,'name',club.name,'category',club.category,'description',club.description,'members',members_count,
   'full',members_count>=50,'joined',exists(select 1 from public.mobile_club_members where club_id=club.id and user_id=actor));
 end if;
 if action not in ('create','join','read','update','invite','rotate-invite','pin','role','remove-member','mute','leave','transfer','delete',
  'messages','send','react','vote','read-chat','events','save-event','cancel-event','rsvp','posts','create-post','delete-post','like',
  'challenges','save-challenge','files','add-file','remove-file','hide','report','capabilities') then
  raise exception 'Unsupported club action.' using errcode='22023';
 end if;

 -- Writes carry an operation id: a retry returns the first result instead of repeating the change.
 if action in ('create','join','update','rotate-invite','pin','role','remove-member','leave','transfer','delete','send','save-event',
  'cancel-event','create-post','delete-post','save-challenge','add-file','remove-file','hide') then
  if not exists(select 1 from public.student_profiles where id=actor and length(btrim(display_name))>0) then
   raise exception 'Add your name to your profile before joining in.' using errcode='22023'; end if;
  op:=(args->>'operation')::uuid;
  if op is null then raise exception 'Operation identity required.' using errcode='22023'; end if;
  payload:=jsonb_build_object('action',action,'args',args);
  select * into previous from public.mobile_club_operations o where o.actor=actor and o.operation=op;
  if found then
   if previous.payload<>payload then raise exception 'Retry changed. Start a new operation.' using errcode='22023'; end if;
   return previous.result;
  end if;
 end if;

 if action='create' then
  cid:=(args->>'id')::uuid;
  insert into public.mobile_clubs(id,name,category,description,rules,owner_user_id)
   values(cid,btrim(args->>'name'),args->>'category',btrim(coalesce(args->>'description','')),btrim(coalesce(args->>'rules','')),actor);
  insert into public.mobile_club_members(club_id,user_id,role) values(cid,actor,'owner');
  result:=public.mobile_club_profile(cid,actor);
 elsif action='join' then
  -- The club row is the capacity lock, so two people cannot both take the last place.
  select * into club from public.mobile_clubs where invite=args->>'token' and invite_active and deleted_at is null for update;
  if not found then raise exception 'This invite is invalid or no longer active.' using errcode='22023'; end if;
  cid:=club.id;
  if not exists(select 1 from public.mobile_club_members where club_id=cid and user_id=actor) then
   if (select count(*) from public.mobile_club_members where club_id=cid)>=50 then raise exception 'This club is full (50 members).' using errcode='22023'; end if;
   insert into public.mobile_club_members(club_id,user_id) values(cid,actor);
  end if;
  result:=public.mobile_club_profile(cid,actor);
 else
  cid:=(args->>'club')::uuid;
  select * into club from public.mobile_clubs where id=cid and deleted_at is null;
  my_role:=public.mobile_club_role(cid,actor);
  if club.id is null or my_role is null then raise exception 'Club unavailable or membership ended.' using errcode='42501'; end if;
  perform 1 from public.mobile_club_members where club_id=cid and user_id=actor for share;

  if action='read' then return public.mobile_club_profile(cid,actor);
  elsif action='capabilities' then
   select * into config from public.mobile_operator_config where singleton and intake_enabled;
   return jsonb_build_object('reports',config.singleton is not null,'operator',config.operator_name,'appeals',config.appeals_email);
  elsif action='invite' then
   return jsonb_build_object('token',club.invite);
  elsif action='mute' then
   update public.mobile_club_members set muted=(args->>'muted')::boolean where club_id=cid and user_id=actor;
   return public.mobile_club_profile(cid,actor);
  elsif action='read-chat' then
   update public.mobile_club_members set last_read_at=clock_timestamp() where club_id=cid and user_id=actor;
   return jsonb_build_object('ok',true);
  elsif action='messages' then
   select coalesce(jsonb_agg(public.mobile_club_message_json(v.id,actor) order by v.at desc,v.id desc),'[]'::jsonb) into result from
    (select g.id,g.at from public.mobile_club_messages g where g.club_id=cid
     and (args->>'beforeAt' is null or (g.at,g.id)<((args->>'beforeAt')::timestamptz,(args->>'beforeId')::uuid))
     order by g.at desc,g.id desc limit 50) v;
   return result;
  elsif action='events' then
   select coalesce(jsonb_agg(public.mobile_club_event_json(e.id,actor) order by e.starts_at,e.id),'[]'::jsonb) into result
    from public.mobile_club_events e where e.club_id=cid and not e.cancelled and e.ends_at>clock_timestamp()-interval '30 days';
   return result;
  elsif action='posts' then
   select coalesce(jsonb_agg(public.mobile_club_post_json(v.id,actor) order by v.at desc,v.id desc),'[]'::jsonb) into result from
    (select x.id,x.at from public.mobile_club_posts x where x.club_id=cid and x.deleted_at is null and not x.hidden
     and (args->>'challenge' is null or x.challenge_id=(args->>'challenge')::uuid)
     and (args->>'beforeAt' is null or (x.at,x.id)<((args->>'beforeAt')::timestamptz,(args->>'beforeId')::uuid))
     order by x.at desc,x.id desc limit 30) v;
   return result;
  elsif action='challenges' then
   select coalesce(jsonb_agg(jsonb_build_object('id',h.id,'title',h.title,'description',h.description,'endsAt',public.mobile_club_ms(h.ends_at),
     'entries',(select count(*) from public.mobile_club_posts x where x.challenge_id=h.id and x.deleted_at is null and not x.hidden)) order by h.ends_at desc),'[]'::jsonb)
    into result from public.mobile_club_challenges h where h.club_id=cid and not h.cancelled;
   return result;
  elsif action='files' then
   select coalesce(jsonb_agg(jsonb_build_object('id',f.id,'title',f.title,'filename',f.filename,'type',f.file_type,'size',f.size,'path',f.path,
     'by',coalesce(p.display_name,'Former member'),'mine',f.uploaded_by=actor,'at',public.mobile_club_ms(f.at)) order by f.at desc),'[]'::jsonb)
    into result from public.mobile_club_files f left join public.student_profiles p on p.id=f.uploaded_by
    where f.club_id=cid and f.deleted_at is null and not f.hidden;
   return result;
  elsif action='react' then
   if args->>'emoji' is null or args->>'emoji' not in ('👍','❤️','😂','🎉','👏','✅','😮','😢') then raise exception 'Choose a supported reaction.' using errcode='22023'; end if;
   if not exists(select 1 from public.mobile_club_messages where id=(args->>'id')::uuid and club_id=cid and not hidden) then raise exception 'Message unavailable.' using errcode='P0002'; end if;
   if (args->>'active')::boolean then
    insert into public.mobile_club_message_reactions values((args->>'id')::uuid,actor,args->>'emoji') on conflict do nothing;
   else delete from public.mobile_club_message_reactions where mobile_club_message_reactions.message=(args->>'id')::uuid and mobile_club_message_reactions.actor=actor and mobile_club_message_reactions.emoji=args->>'emoji'; end if;
   return public.mobile_club_message_json((args->>'id')::uuid,actor);
  elsif action='vote' then
   select g.poll_options into options from public.mobile_club_messages g where g.id=(args->>'id')::uuid and g.club_id=cid and g.kind='poll' and not g.hidden;
   if options is null then raise exception 'Poll unavailable.' using errcode='P0002'; end if;
   if (args->>'option')::integer not between 0 and jsonb_array_length(options)-1 then raise exception 'Choose one of the poll options.' using errcode='22023'; end if;
   insert into public.mobile_club_poll_votes values((args->>'id')::uuid,actor,(args->>'option')::integer)
    on conflict on constraint mobile_club_poll_votes_pkey do update set option=excluded.option;
   return public.mobile_club_message_json((args->>'id')::uuid,actor);
  elsif action='rsvp' then
   select * into ev from public.mobile_club_events where id=(args->>'id')::uuid and club_id=cid;
   if ev.id is null or ev.cancelled then raise exception 'This event is unavailable.' using errcode='P0002'; end if;
   if ev.ends_at<=clock_timestamp() then raise exception 'This event has ended.' using errcode='22023'; end if;
   if args->>'status' not in ('going','maybe','cant') then raise exception 'Choose Going, Maybe or Can''t.' using errcode='22023'; end if;
   insert into public.mobile_club_rsvps values(ev.id,actor,args->>'status') on conflict on constraint mobile_club_rsvps_pkey do update set status=excluded.status,at=clock_timestamp();
   return public.mobile_club_event_json(ev.id,actor);
  elsif action='like' then
   if not exists(select 1 from public.mobile_club_posts where id=(args->>'id')::uuid and club_id=cid and deleted_at is null and not hidden) then raise exception 'Post unavailable.' using errcode='P0002'; end if;
   if (args->>'active')::boolean then insert into public.mobile_club_post_likes values((args->>'id')::uuid,actor) on conflict do nothing;
   else delete from public.mobile_club_post_likes where mobile_club_post_likes.post=(args->>'id')::uuid and mobile_club_post_likes.actor=actor; end if;
   return public.mobile_club_post_json((args->>'id')::uuid,actor);
  elsif action='report' then
   select * into config from public.mobile_operator_config where singleton and intake_enabled;
   if config.singleton is null then raise exception 'Reporting is not set up yet. No report was sent.' using errcode='22023'; end if;
   target_id:=(args->>'target')::uuid; kind:=args->>'kind';
   if kind='message' then select to_jsonb(g) into snapshot from public.mobile_club_messages g where g.id=target_id and g.club_id=cid;
   elsif kind='post' then select to_jsonb(x) into snapshot from public.mobile_club_posts x where x.id=target_id and x.club_id=cid and x.deleted_at is null;
   elsif kind='file' then select to_jsonb(f) into snapshot from public.mobile_club_files f where f.id=target_id and f.club_id=cid and f.deleted_at is null; end if;
   if snapshot is null then raise exception 'Report target unavailable.' using errcode='P0002'; end if;
   insert into public.mobile_club_reports(id,club_id,reporter,target_kind,target,reason,detail,snapshot)
    values((args->>'id')::uuid,cid,actor,kind,target_id,args->>'reason',btrim(args->>'detail'),snapshot) on conflict(reporter,target_kind,target) do nothing;
   select * into report from public.mobile_club_reports r where r.reporter=actor and r.target_kind=kind and r.target=target_id;
   if report.reason in ('Threat','Self-harm','Illegal content') or
      (select count(distinct reporter) from public.mobile_club_reports r where r.target_kind=kind and r.target=target_id and r.status='pending')>=3 then
    if kind='message' then update public.mobile_club_messages set hidden=true where id=target_id;
    elsif kind='post' then update public.mobile_club_posts set hidden=true where id=target_id;
    else update public.mobile_club_files set hidden=true where id=target_id; end if;
   end if;
   return jsonb_build_object('receipt',report.id,'status',report.status);
  end if;

  -- Writes below are recorded with their operation id.
  if action='send' then
   kind:=coalesce(args->>'kind','text');
   if kind not in ('text','poll') then raise exception 'Unsupported message.' using errcode='22023'; end if;
   if length(btrim(coalesce(args->>'body','')))not between 1 and 4000 then raise exception 'Write a message of up to 4,000 characters.' using errcode='22023'; end if;
   if kind='poll' then
    options:=args->'options';
    if jsonb_typeof(options) is distinct from 'array' or jsonb_array_length(options) not between 2 and 6 or exists(
      select 1 from jsonb_array_elements(options) o where jsonb_typeof(o)<>'string' or length(btrim(o#>>'{}')) not between 1 and 80) then
     raise exception 'A poll needs 2 to 6 options of up to 80 characters.' using errcode='22023'; end if;
   end if;
   insert into public.mobile_club_messages(id,club_id,author,kind,body,poll_options) values((args->>'id')::uuid,cid,actor,kind,btrim(args->>'body'),
    case when kind='poll' then (select jsonb_agg(btrim(o#>>'{}')) from jsonb_array_elements(options) o) end);
   result:=public.mobile_club_message_json((args->>'id')::uuid,actor);
  elsif action='create-post' then
   kind:=args->>'mediaKind'; path:=nullif(args->>'mediaPath','');
   if kind not in ('photo','video','text') then raise exception 'Choose a photo, video or text post.' using errcode='22023'; end if;
   if kind<>'text' then
    if path is null or left(path,37)<>cid::text||'/' then raise exception 'Upload the file to this club first.' using errcode='22023'; end if;
    obj_size:=coalesce(public.mobile_club_object_size(path),case when to_regclass('storage.objects') is null then (args->>'size')::bigint end);
    if obj_size is null then raise exception 'The upload has not finished. Try again.' using errcode='22023'; end if;
    if kind='photo' and obj_size>8000000 then raise exception 'Photos must be 8 MB or smaller.' using errcode='22023'; end if;
    if kind='video' and (obj_size>50000000 or coalesce((args->>'durationS')::numeric,0)>61) then raise exception 'Videos must be 60 seconds and 50 MB or smaller.' using errcode='22023'; end if;
   end if;
   if nullif(args->>'challenge','') is not null and not exists(select 1 from public.mobile_club_challenges h where h.id=(args->>'challenge')::uuid and h.club_id=cid and not h.cancelled and h.ends_at>clock_timestamp()) then
    raise exception 'This challenge has ended.' using errcode='22023'; end if;
   insert into public.mobile_club_posts(id,club_id,author,title,caption,media_kind,media_path,thumb_path,width,height,duration_s,size,challenge_id)
    values((args->>'id')::uuid,cid,actor,btrim(args->>'title'),btrim(coalesce(args->>'caption','')),kind,path,
     case when kind='video' and left(coalesce(args->>'thumbPath',''),37)=cid::text||'/' then args->>'thumbPath' end,
     (args->>'width')::integer,(args->>'height')::integer,(args->>'durationS')::numeric,obj_size,nullif(args->>'challenge','')::uuid);
   result:=public.mobile_club_post_json((args->>'id')::uuid,actor);
  elsif action='delete-post' then
   select * into post from public.mobile_club_posts where id=(args->>'id')::uuid and club_id=cid and deleted_at is null;
   if post.id is null then raise exception 'Post unavailable.' using errcode='P0002'; end if;
   if post.author<>actor and my_role='member' then raise exception 'Only the author or an admin can delete this post.' using errcode='42501'; end if;
   update public.mobile_club_posts set deleted_at=clock_timestamp() where id=post.id;
   result:=jsonb_build_object('id',post.id,'paths',(select coalesce(jsonb_agg(p),'[]'::jsonb) from unnest(array[post.media_path,post.thumb_path]) p where p is not null));
  elsif action='add-file' then
   path:=args->>'path';
   if path is null or left(path,37)<>cid::text||'/' then raise exception 'Upload the file to this club first.' using errcode='22023'; end if;
   obj_size:=coalesce(public.mobile_club_object_size(path),case when to_regclass('storage.objects') is null then (args->>'size')::bigint end);
   if obj_size is null then raise exception 'The upload has not finished. Try again.' using errcode='22023'; end if;
   if obj_size>10000000 then raise exception 'Files must be 10 MB or smaller.' using errcode='22023'; end if;
   insert into public.mobile_club_files(id,club_id,title,filename,file_type,size,path,uploaded_by)
    values((args->>'id')::uuid,cid,btrim(coalesce(nullif(args->>'title',''),args->>'filename')),args->>'filename',coalesce(args->>'fileType','application/octet-stream'),obj_size,path,actor);
   result:=jsonb_build_object('id',(args->>'id')::uuid);
  elsif action='remove-file' then
   select f.path,f.uploaded_by into path,target_id from public.mobile_club_files f where f.id=(args->>'id')::uuid and f.club_id=cid and f.deleted_at is null;
   if path is null then raise exception 'File unavailable.' using errcode='P0002'; end if;
   if target_id<>actor and my_role='member' then raise exception 'Only the uploader or an admin can remove this file.' using errcode='42501'; end if;
   update public.mobile_club_files set deleted_at=clock_timestamp() where id=(args->>'id')::uuid;
   result:=jsonb_build_object('id',(args->>'id')::uuid,'paths',jsonb_build_array(path));
  elsif action='leave' then
   if my_role='owner' then
    if (select count(*) from public.mobile_club_members where club_id=cid)>1 then
     raise exception 'Make someone else the owner before leaving, or delete the club.' using errcode='22023'; end if;
    update public.mobile_clubs set deleted_at=clock_timestamp(),invite_active=false where id=cid;
   end if;
   delete from public.mobile_club_members where club_id=cid and user_id=actor;
   result:=jsonb_build_object('left',cid);
  else
   -- Everything else is for admins (and some only for the owner).
   if my_role='member' then raise exception 'Only club admins can do this.' using errcode='42501'; end if;
   if action='update' then
    if (args->>'revision')::integer is distinct from club.revision then raise exception 'The club changed. Review it and save again.' using errcode='40001'; end if;
    update public.mobile_clubs set name=btrim(args->>'name'),category=args->>'category',description=btrim(coalesce(args->>'description','')),
     rules=btrim(coalesce(args->>'rules','')),revision=revision+1 where id=cid;
   elsif action='rotate-invite' then
    update public.mobile_clubs set invite=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','') where id=cid;
   elsif action='pin' then
    update public.mobile_clubs set pinned_text=nullif(btrim(coalesce(args->>'text','')),''),
     pinned_by=case when nullif(btrim(coalesce(args->>'text','')),'') is null then null else actor end,
     pinned_at=case when nullif(btrim(coalesce(args->>'text','')),'') is null then null else clock_timestamp() end where id=cid;
   elsif action in ('role','remove-member','transfer') then
    target_id:=(args->>'user')::uuid; target_role:=public.mobile_club_role(cid,target_id);
    if target_role is null then raise exception 'Choose a current member.' using errcode='22023'; end if;
    if target_role='owner' then raise exception 'The owner cannot be changed or removed here.' using errcode='42501'; end if;
    if action='remove-member' then
     if target_role='admin' and my_role<>'owner' then raise exception 'Only the owner can remove an admin.' using errcode='42501'; end if;
     delete from public.mobile_club_members where club_id=cid and user_id=target_id;
    elsif my_role<>'owner' then raise exception 'Only the club owner can change roles.' using errcode='42501';
    elsif action='role' then
     if args->>'role' not in ('admin','member') then raise exception 'Choose Admin or Member.' using errcode='22023'; end if;
     update public.mobile_club_members set role=args->>'role' where club_id=cid and user_id=target_id;
    else
     update public.mobile_club_members set role='admin' where club_id=cid and user_id=actor;
     update public.mobile_club_members set role='owner' where club_id=cid and user_id=target_id;
     update public.mobile_clubs set owner_user_id=target_id where id=cid;
    end if;
   elsif action='delete' then
    if my_role<>'owner' then raise exception 'Only the club owner can delete the club.' using errcode='42501'; end if;
    update public.mobile_clubs set deleted_at=clock_timestamp(),invite_active=false where id=cid;
    delete from public.mobile_club_members where club_id=cid;
    result:=jsonb_build_object('deleted',cid);
   elsif action='save-event' then
    starts:=to_timestamp((args->>'startsAt')::numeric/1000); ends:=to_timestamp((args->>'endsAt')::numeric/1000); zone:=args->>'timezone';
    if not exists(select 1 from pg_catalog.pg_timezone_names where name=zone) then raise exception 'Invalid timezone.' using errcode='22023'; end if;
    if starts is null or ends is null or ends<=starts or ends>starts+interval '24 hours' then raise exception 'End the event after it starts, within 24 hours.' using errcode='22023'; end if;
    select * into ev from public.mobile_club_events where id=(args->>'id')::uuid;
    if ev.id is not null then
     if ev.club_id<>cid or ev.cancelled then raise exception 'This event is unavailable.' using errcode='P0002'; end if;
     if (args->>'revision')::integer is distinct from ev.revision then raise exception 'The event changed. Review it and save again.' using errcode='40001'; end if;
     update public.mobile_club_events set title=btrim(args->>'title'),starts_at=starts,ends_at=ends,timezone=zone,place=btrim(coalesce(args->>'place','')),
      notes=btrim(coalesce(args->>'notes','')),revision=revision+1 where id=ev.id;
    else
     if starts<clock_timestamp()-interval '1 hour' then raise exception 'Choose a time that has not passed.' using errcode='22023'; end if;
     insert into public.mobile_club_events(id,club_id,title,starts_at,ends_at,timezone,place,notes,created_by)
      values((args->>'id')::uuid,cid,btrim(args->>'title'),starts,ends,zone,btrim(coalesce(args->>'place','')),btrim(coalesce(args->>'notes','')),actor);
     -- New events are announced in the chat, with RSVP buttons.
     insert into public.mobile_club_messages(id,club_id,author,kind,body,event_id) values(gen_random_uuid(),cid,actor,'event',btrim(args->>'title'),(args->>'id')::uuid);
    end if;
    result:=public.mobile_club_event_json((args->>'id')::uuid,actor);
   elsif action='cancel-event' then
    update public.mobile_club_events set cancelled=true,revision=revision+1 where id=(args->>'id')::uuid and club_id=cid;
    if not found then raise exception 'This event is unavailable.' using errcode='P0002'; end if;
   elsif action='save-challenge' then
    ends:=to_timestamp((args->>'endsAt')::numeric/1000);
    if ends is null or ends<=clock_timestamp() then raise exception 'Choose an end date in the future.' using errcode='22023'; end if;
    insert into public.mobile_club_challenges(id,club_id,title,description,ends_at,created_by)
     values((args->>'id')::uuid,cid,btrim(args->>'title'),btrim(coalesce(args->>'description','')),ends,actor)
     on conflict(id) do update set title=excluded.title,description=excluded.description,ends_at=excluded.ends_at
     where public.mobile_club_challenges.club_id=cid;
   elsif action='hide' then
    target_id:=(args->>'target')::uuid;
    if args->>'kind'='message' then update public.mobile_club_messages set hidden=true where id=target_id and club_id=cid;
    elsif args->>'kind'='post' then update public.mobile_club_posts set hidden=true where id=target_id and club_id=cid;
    else update public.mobile_club_files set hidden=true where id=target_id and club_id=cid; end if;
   end if;
   if result is null then result:=coalesce(public.mobile_club_profile(cid,actor),jsonb_build_object('id',cid)); end if;
  end if;
 end if;
 if op is not null then insert into public.mobile_club_operations(actor,operation,payload,result) values(actor,op,payload,result); end if;
 return result;
end$$;
revoke all on function public.mobile_clubs_core(text,jsonb) from public,anon,authenticated;

-- Same access rules as every other mobile RPC: Google accounts only, one call per user at a time.
create function public.mobile_clubs_api(action text,args jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 perform public.mobile_require_google();
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 return public.mobile_clubs_core(action,args);
end$$;
revoke all on function public.mobile_clubs_api(text,jsonb) from public,anon;
grant execute on function public.mobile_clubs_api(text,jsonb) to authenticated;

-- Operator decisions on club reports, through service_role only (as for room reports).
create function public.mobile_club_report_decision(report_id uuid,decision text) returns void
language plpgsql security definer set search_path='' as $$
declare report public.mobile_club_reports;
begin
 if decision not in ('dismiss','remove') then raise exception 'Invalid decision'; end if;
 select * into report from public.mobile_club_reports where id=report_id for update;
 if not found then raise exception 'Report unavailable'; end if;
 update public.mobile_club_reports set status=case when decision='dismiss' then 'dismissed' else 'removed' end
  where target_kind=report.target_kind and target=report.target;
 if report.target_kind='message' then update public.mobile_club_messages set hidden=decision='remove' where id=report.target;
 elsif report.target_kind='post' then update public.mobile_club_posts set hidden=decision='remove' where id=report.target;
 else update public.mobile_club_files set hidden=decision='remove' where id=report.target; end if;
end$$;
revoke all on function public.mobile_club_report_decision(uuid,text) from public,anon,authenticated;
do $$ begin if exists(select 1 from pg_roles where rolname='service_role') then
 grant select on public.mobile_club_reports to service_role;
 grant execute on function public.mobile_club_report_decision(uuid,text) to service_role;
end if; end$$;

-- Push: generic copy only, never the club name or message text. Muted members are skipped.
create function public.mobile_club_message_push() returns trigger
language plpgsql security definer set search_path='' as $$
declare batch jsonb;
begin
 if NEW.hidden or to_regnamespace('net') is null then return null; end if;
 for batch in
  select jsonb_agg(jsonb_build_object('to',token,'title','StudyPilot','body',case when NEW.kind='event' then 'New event in one of your clubs' else 'New message in one of your clubs' end,
    'sound','default','priority','high','channelId','club-messages','data',jsonb_build_object('type','club-message','club',NEW.club_id)))
  from (select t.token,(row_number() over (order by t.token)-1)/100 as chunk
        from public.mobile_push_tokens t
        join public.mobile_club_members m on m.user_id=t.owner and m.club_id=NEW.club_id and not m.muted
        join public.mobile_clubs c on c.id=NEW.club_id and c.deleted_at is null
        where t.owner<>NEW.author and public.mobile_google_user(t.owner)) recipients
  group by chunk
 loop
  begin
   perform net.http_post(url:='https://exp.host/--/api/v2/push/send',body:=batch,
    headers:='{"Content-Type":"application/json","Accept":"application/json"}'::jsonb);
  exception when others then raise warning 'club message push not queued: %',sqlerrm;
  end;
 end loop;
 return null;
end$$;
revoke all on function public.mobile_club_message_push() from public,anon,authenticated;
create trigger mobile_club_message_push after insert on public.mobile_club_messages for each row execute function public.mobile_club_message_push();

-- Realtime: content-free "changed" signals on mobile-club:<id>, readable by members only.
create function public.mobile_club_signal_allowed(topic text) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare club uuid;
begin
 if topic is null or topic !~* '^mobile-club:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return false; end if;
 club:=substr(topic,13)::uuid;
 return coalesce(public.mobile_google_user(auth.uid()),false) and public.mobile_club_role(club,auth.uid()) is not null;
end$$;
revoke all on function public.mobile_club_signal_allowed(text) from public,anon;
grant execute on function public.mobile_club_signal_allowed(text) to authenticated;

create function public.mobile_club_signal() returns trigger
language plpgsql security definer set search_path='' as $$
declare item jsonb; club uuid;
begin
 item:=to_jsonb(case when TG_OP='DELETE' then OLD else NEW end);
 if TG_TABLE_NAME='mobile_clubs' then club:=(item->>'id')::uuid;
 elsif TG_TABLE_NAME in ('mobile_club_message_reactions','mobile_club_poll_votes') then
  select g.club_id into club from public.mobile_club_messages g where g.id=(item->>'message')::uuid;
 elsif TG_TABLE_NAME='mobile_club_rsvps' then select e.club_id into club from public.mobile_club_events e where e.id=(item->>'event_id')::uuid;
 elsif TG_TABLE_NAME='mobile_club_post_likes' then select x.club_id into club from public.mobile_club_posts x where x.id=(item->>'post')::uuid;
 else club:=(item->>'club_id')::uuid;
 end if;
 if club is not null then
  begin
   perform realtime.send(jsonb_build_object('kind',TG_TABLE_NAME),'changed','mobile-club:'||club::text,true);
  exception when others then raise warning 'club signal not sent: %',sqlerrm;
  end;
 end if;
 return null;
end$$;
revoke all on function public.mobile_club_signal() from public,anon,authenticated;
do $$ declare t text; begin
 foreach t in array array['mobile_clubs','mobile_club_members','mobile_club_messages','mobile_club_message_reactions','mobile_club_poll_votes',
  'mobile_club_events','mobile_club_rsvps','mobile_club_posts','mobile_club_post_likes','mobile_club_challenges','mobile_club_files'] loop
  execute format('create trigger mobile_club_signal after insert or update or delete on public.%I for each row execute function public.mobile_club_signal()',t);
 end loop;
end$$;
do $$
begin
 if to_regclass('realtime.messages') is not null then
  execute $policy$create policy "mobile club members receive club signals" on realtime.messages
   for select to authenticated
   using (realtime.messages.extension='broadcast' and public.mobile_club_signal_allowed((select realtime.topic())))$policy$;
 end if;
end$$;

-- Private media bucket. Uploads and reads go through signed URLs from the mobile-club-media
-- function, which checks membership first, so clients get no direct storage policies.
do $$
begin
 if to_regclass('storage.buckets') is not null then
  insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values('club-media','club-media',false,52428800,array['image/jpeg','image/webp','image/png','video/mp4','application/pdf',
   'application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.presentationml.presentation',
   'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
  on conflict(id) do nothing;
 end if;
end$$;
commit;

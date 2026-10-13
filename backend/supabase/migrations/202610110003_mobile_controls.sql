begin;
alter table public.mobile_rooms add column owner_user_id uuid references auth.users(id);
alter table public.mobile_rooms add column revision bigint not null default 0;
alter table public.mobile_rooms add column deleted_at timestamptz;
-- Only unambiguous attributable creation evidence is eligible for automatic backfill.
update public.mobile_rooms r set owner_user_id=e.actor from (
 select room_id,(array_agg(distinct actor))[1] actor from public.mobile_room_activity where action='Created room' group by room_id having count(distinct actor)=1
) e where e.room_id=r.id and exists(select 1 from public.mobile_room_members m where m.room_id=r.id and m.user_id=e.actor);
update public.mobile_rooms r set owner_user_id=r.created_by where owner_user_id is null and exists(select 1 from public.mobile_room_members m where m.room_id=r.id and m.user_id=r.created_by);
create table public.mobile_control_previews(token uuid primary key default gen_random_uuid(),owner uuid not null references auth.users(id),kind text not null,target text not null,args jsonb not null,fingerprint text not null,impact jsonb not null,expires timestamptz not null default now()+interval '10 minutes');
create table public.mobile_control_receipts(owner uuid not null references auth.users(id),operation uuid not null,token uuid not null,result jsonb not null,primary key(owner,operation));
create table public.mobile_deleted_targets(owner uuid not null references auth.users(id),target text not null,kind text not null,at timestamptz not null default now(),primary key(owner,target));
create table public.mobile_room_transfers(room_id uuid primary key references public.mobile_rooms(id),sender uuid not null references auth.users(id),recipient uuid not null references auth.users(id),expires timestamptz not null default now()+interval '7 days');
create table public.mobile_room_cleanup(room_id uuid primary key references public.mobile_rooms(id),requested timestamptz not null default now(),deadline timestamptz not null default now()+interval '24 hours',completed timestamptz,attempts integer not null default 0,error text);
alter table public.mobile_control_previews enable row level security;
alter table public.mobile_control_receipts enable row level security;
alter table public.mobile_deleted_targets enable row level security;
alter table public.mobile_room_transfers enable row level security;
alter table public.mobile_room_cleanup enable row level security;
revoke all on public.mobile_control_previews,public.mobile_control_receipts,public.mobile_deleted_targets,public.mobile_room_transfers,public.mobile_room_cleanup from public,anon,authenticated;

create function public.mobile_control_fingerprint(student uuid,rid uuid default null) returns text language sql security definer set search_path='' as $$
 select md5(concat(
 (select document::text from public.mobile_academics where owner=student),
 (select document::text from public.mobile_planner where owner=student),
 (select document::text from public.mobile_grading where owner=student),
 (select document::text from public.mobile_study where owner=student),
 case when rid is null then '' else concat((select row(r.*)::text from public.mobile_rooms r where id=rid),
 (select count(*)::text from public.mobile_room_members where room_id=rid),
 (select max(at)::text from public.mobile_room_activity where room_id=rid),
 (select max(at)::text from public.mobile_room_messages where room_id=rid),
 (select max(edited_at)::text from public.mobile_room_resources where room_id=rid),
 (select max(edited_at)::text from public.mobile_room_reminders where room_id=rid)) end));
$$;
revoke all on function public.mobile_control_fingerprint(uuid,uuid) from public,anon,authenticated;

-- Check the next eight weeks before reactivating retained schedules. A conflict
-- blocks restore until the student changes one of the schedules explicitly.
create function public.mobile_restore_conflicts(student uuid,course text) returns jsonb
language sql stable security definer set search_path='' as $$
 with source as (select document from public.mobile_planner where owner=student),
 dates as (select generate_series(current_date,current_date+56,interval '1 day')::date study_date),
 candidates as (
  select d.study_date,s.value->>'id' id,v.value->>'courseId' course_id,
   (s.value->>'removedFrom')::numeric removed_from,
   coalesce(e.value->>'start',v.value->>'start') start_time,
   coalesce(e.value->>'end',v.value->>'end') end_time,
   v.value->>'timezone' zone,coalesce(e.value->>'fold',v.value->>'fold') fold
  from source p cross join dates d cross join lateral jsonb_array_elements(coalesce(p.document->'series','[]')) s(value)
  cross join lateral (select item value from jsonb_array_elements(s.value->'versions') item where item->>'from'<=d.study_date::text order by item->>'from' desc limit 1) v
  left join lateral (select item value from jsonb_array_elements(coalesce(s.value->'exceptions','[]')) item where item->>'date'=d.study_date::text limit 1) e on true
  where not coalesce((v.value->>'cancelled')::boolean,false)
   and not coalesce((e.value->>'cancelled')::boolean,false)
   and v.value->'days' @> jsonb_build_array(extract(dow from d.study_date)::integer)
   and (coalesce(v.value->>'periodStart','')='' or d.study_date::text>=v.value->>'periodStart')
   and (coalesce(v.value->>'periodEnd','')='' or d.study_date::text<=v.value->>'periodEnd')
 ),
 relevant as (
  select c.* from candidates c
  where case
   when c.removed_from is null then true
   when c.removed_from>=(extract(epoch from c.study_date::timestamp)+38*3600)*1000 then true
   when c.removed_from<=(extract(epoch from c.study_date::timestamp)-14*3600)*1000 then false
   else c.removed_from>public.mobile_wall_instant(c.study_date::text,c.start_time,c.zone,c.fold)
  end
   and (c.course_id=course or exists(select 1 from public.mobile_academics a cross join lateral jsonb_array_elements(a.document->'courses') item where a.owner=student and item->>'id'=c.course_id and coalesce((item->>'archived')::boolean,false)=false))
 ),
 conflicts as (
  select jsonb_build_object('date',a.study_date,'series',a.id,'otherSeries',b.id) detail
  from relevant a join relevant b on b.study_date=a.study_date and b.id<>a.id and b.course_id<>course
  where a.course_id=course
   and (a.study_date>current_date or a.start_time>((now() at time zone a.zone)::time)::text)
   and case when a.zone=b.zone then a.start_time<b.end_time and b.start_time<a.end_time
    else public.mobile_wall_instant(a.study_date::text,a.start_time,a.zone,a.fold)<public.mobile_wall_instant(b.study_date::text,b.end_time,b.zone,b.fold)
     and public.mobile_wall_instant(b.study_date::text,b.start_time,b.zone,b.fold)<public.mobile_wall_instant(a.study_date::text,a.end_time,a.zone,a.fold) end
  order by a.study_date,a.id,b.id limit 50
 )
 select coalesce(jsonb_agg(detail),'[]'::jsonb) from conflicts;
$$;
revoke all on function public.mobile_restore_conflicts(uuid,text) from public,anon,authenticated;

create function public.mobile_controls_preview(kind text,target text,args jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
#variable_conflict use_variable
declare student uuid:=auth.uid(); a jsonb;p jsonb;g jsonb;c jsonb;s jsonb;v jsonb;mark jsonb;impact jsonb;ticket uuid;rid uuid;room public.mobile_rooms;instant numeric;stamp text;
begin
 if student is null then raise exception 'Sign in required' using errcode='28000';end if;
 perform pg_advisory_xact_lock(hashtextextended(student::text,0));
 if kind in ('room-delete','room-leave','room-transfer','room-accept') then
   rid:=target::uuid;select * into room from public.mobile_rooms where id=rid for update;
   if room.id is null or room.deleted_at is not null or not exists(select 1 from public.mobile_room_members where room_id=rid and user_id=student) then raise exception 'Room unavailable' using errcode='42501';end if;
   if kind in ('room-delete','room-transfer') and room.owner_user_id is distinct from student then raise exception 'Only the verified room owner can do this' using errcode='42501';end if;
   if kind='room-leave' and room.owner_user_id=student then raise exception 'Transfer ownership and wait for acceptance, or delete the room before leaving' using errcode='22023';end if;
   if kind='room-accept' and not exists(select 1 from public.mobile_room_transfers where room_id=rid and recipient=student and sender=room.owner_user_id and expires>now()) then raise exception 'Transfer unavailable or expired' using errcode='22023';end if;
   impact:=jsonb_build_object('name',room.name,'members',(select count(*) from public.mobile_room_members where room_id=rid),'tasks',(select count(*) from public.mobile_room_tasks where room_id=rid and deleted_at is null),'messages',(select count(*) from public.mobile_room_messages where room_id=rid),'library',(select count(*) from public.mobile_room_resources where room_id=rid and deleted_at is null),'files',(select count(*) from public.mobile_private_files f join public.mobile_room_resources r on r.id=f.resource where r.room_id=rid),'reminders',(select count(*) from public.mobile_room_reminders where room_id=rid and not cancelled));
 else
   select document into a from public.mobile_academics where owner=student for update;
   select document into p from public.mobile_planner where owner=student for update;
   select document into g from public.mobile_grading where owner=student for update;
   if kind='timetable' then
     if args->>'scope' not in ('single','series','subject') then raise exception 'Choose removal scope' using errcode='22023';end if;
     if args->>'scope'='subject' then select item into c from jsonb_array_elements(a->'courses') item where item->>'id'=target;instant:=extract(epoch from clock_timestamp())*1000;
     else
       select item into s from jsonb_array_elements(p->'series') item where item->>'id'=target;
       select item into v from jsonb_array_elements(s->'versions') item where item->>'from'<=args->>'date' order by item->>'from' desc limit 1;
       select item into c from jsonb_array_elements(a->'courses') item where item->>'id'=v->>'courseId';
       v:=v||coalesce((select item from jsonb_array_elements(s->'exceptions') item where item->>'date'=args->>'date'),'{}'::jsonb);
       instant:=public.mobile_wall_instant(args->>'date',v->>'start',v->>'timezone',v->>'fold');
       mark:=p->'attendance'->(target||':'||(args->>'date'));
       if args->>'scope'='series' and instant<=extract(epoch from now())*1000 then raise exception 'Choose a future occurrence for series removal' using errcode='22023';end if;
     end if;
     if c is null then raise exception 'Course or class unavailable' using errcode='42501';end if;
     args:=args||jsonb_build_object('effective',instant,'course',c->>'id','period',c->>'periodId','preserve',coalesce((args->>'preserve')::boolean,true));
   else
     select item into c from jsonb_array_elements(a->'courses') item where item->>'id'=target;
     if c is null or kind not in ('course-delete','course-archive','course-restore') then raise exception 'Course unavailable' using errcode='42501';end if;
   end if;
   impact:=jsonb_build_object('name',c->>'name','code',c->>'code','period',(select item->>'name' from jsonb_array_elements(a->'periods') item where item->>'id'=c->>'periodId'),'series',(select count(*) from jsonb_array_elements(p->'series') item where item->'versions'->0->>'courseId'=c->>'id'),'exceptions',(select count(*) from jsonb_array_elements(p->'series') item cross join lateral jsonb_array_elements(item->'exceptions') e where item->'versions'->0->>'courseId'=c->>'id'),'deadlines',(select count(*) from jsonb_array_elements(p->'deadlines') item where item->>'courseId'=c->>'id'),'assessments',coalesce(jsonb_array_length(g->'courses'->(c->>'id')->'assessments'),0),'attendance',(select count(*) from jsonb_each(coalesce(p->'attendance','{}')) entry where exists(select 1 from jsonb_array_elements(p->'series') item where item->'versions'->0->>'courseId'=c->>'id' and entry.key like (item->>'id')||':%')),'mark',mark,'effective',instant,'timezone',coalesce(v->>'timezone',(select study_timezone from public.student_profiles where id=student)),'activeFocus',exists(select 1 from public.mobile_study st cross join lateral jsonb_array_elements(st.document->'sessions') item where st.owner=student and item->>'courseId'=c->>'id' and item->>'status' in ('running','paused')));
   if kind='course-restore' then impact:=impact||jsonb_build_object('conflicts',public.mobile_restore_conflicts(student,target));end if;
 end if;
 stamp:=public.mobile_control_fingerprint(student,rid);
 insert into public.mobile_control_previews(owner,kind,target,args,fingerprint,impact) values(student,kind,target,args,stamp,impact) returning token into ticket;
 return jsonb_build_object('token',ticket,'kind',kind,'target',target,'impact',impact,'args',args,'expires',now()+interval '10 minutes');
end;$$;
revoke all on function public.mobile_controls_preview(text,text,jsonb) from public;
grant execute on function public.mobile_controls_preview(text,text,jsonb) to authenticated;

create function public.mobile_controls_commit(token uuid,operation uuid,confirmation text default '') returns jsonb
language plpgsql security definer set search_path='' as $$
#variable_conflict use_variable
declare student uuid:=auth.uid();preview public.mobile_control_previews;receipt public.mobile_control_receipts;a jsonb;p jsonb;g jsonb;st jsonb;s jsonb;v jsonb;e jsonb;result jsonb;changed jsonb:='[]';list jsonb;ids text[];target text;idx integer;field text;rid uuid;room public.mobile_rooms;scope text;instant numeric;recipient uuid;
begin
 if student is null then raise exception 'Sign in required' using errcode='28000';end if;
 perform pg_advisory_xact_lock(hashtextextended(student::text,0));
 select * into receipt from public.mobile_control_receipts where owner=student and mobile_control_receipts.operation=operation;
 if found then if receipt.token<>token then raise exception 'Changed retry' using errcode='22023';end if;return receipt.result;end if;
 select * into preview from public.mobile_control_previews where mobile_control_previews.token=token and owner=student;
 if not found or preview.expires<now() then raise exception 'Preview expired. Review a new preview' using errcode='40001';end if;
 target:=preview.target;
 if preview.kind like 'room-%' then
   rid:=target::uuid;select * into room from public.mobile_rooms where id=rid for update;
   if room.deleted_at is not null or not exists(select 1 from public.mobile_room_members where room_id=rid and user_id=student) then raise exception 'Room unavailable' using errcode='42501';end if;
 else
   select document into a from public.mobile_academics where owner=student for update;
   select document into p from public.mobile_planner where owner=student for update;
   select document into g from public.mobile_grading where owner=student for update;
   select document into st from public.mobile_study where owner=student for update;
 end if;
 if preview.fingerprint<>public.mobile_control_fingerprint(student,rid) then raise exception 'Preview changed. Review and confirm again' using errcode='40001';end if;
 if preview.kind in ('course-delete','room-delete') and confirmation<>'DELETE' then raise exception 'Type DELETE to confirm' using errcode='22023';end if;
 if preview.kind in ('room-delete','room-transfer') and room.owner_user_id is distinct from student then raise exception 'Only the verified room owner can do this' using errcode='42501';end if;
 if preview.kind='room-delete' then
   update public.mobile_rooms set deleted_at=now(),invite_active=false,revision=revision+1 where id=rid;
   delete from public.mobile_room_members where room_id=rid;
   update public.mobile_room_reminders set cancelled=true,revision=revision+1 where room_id=rid;
   delete from public.mobile_room_transfers where room_id=rid;
   insert into public.mobile_room_cleanup(room_id) values(rid) on conflict do nothing;
 elsif preview.kind='room-leave' then
   if room.owner_user_id=student then raise exception 'Transfer ownership or delete before leaving' using errcode='22023';end if;
   delete from public.mobile_room_members where room_id=rid and user_id=student;
 elsif preview.kind='room-transfer' then
   recipient:=(preview.args->>'recipient')::uuid;
   if recipient=student or not exists(select 1 from public.mobile_room_members where room_id=rid and user_id=recipient) then raise exception 'Choose another current member' using errcode='22023';end if;
   insert into public.mobile_room_transfers(room_id,sender,recipient) values(rid,student,recipient) on conflict(room_id) do update set sender=student,recipient=excluded.recipient,expires=now()+interval '7 days';
 elsif preview.kind='room-accept' then
   select t.recipient into recipient from public.mobile_room_transfers t where t.room_id=rid and t.recipient=student and t.sender=room.owner_user_id and t.expires>now() for update;
   if recipient is null then raise exception 'Transfer unavailable or expired' using errcode='22023';end if;
   update public.mobile_rooms set owner_user_id=student,revision=revision+1 where id=rid;
   delete from public.mobile_room_transfers where room_id=rid;
 elsif preview.kind in ('course-archive','course-restore') then
   if preview.kind='course-restore' and jsonb_array_length(public.mobile_restore_conflicts(student,target))>0 then raise exception 'Resolve overlapping classes before restoring this course' using errcode='22023';end if;
   select coalesce(jsonb_agg(case when item->>'id'=target then item||jsonb_build_object('archived',preview.kind='course-archive') else item end),'[]') into list from jsonb_array_elements(a->'courses') item;
   a:=a||jsonb_build_object('courses',list,'revision',(a->>'revision')::integer+1);
 elsif preview.kind='course-delete' then
   select array_agg(item->>'id') into ids from jsonb_array_elements(p->'series') item where item->'versions'->0->>'courseId'=target;
   insert into public.mobile_deleted_targets(owner,target,kind) values(student,target,'course') on conflict do nothing;
   insert into public.mobile_deleted_targets(owner,target,kind) select student,item->>'id','series' from jsonb_array_elements(p->'series') item where item->>'id'=any(ids) on conflict do nothing;
   insert into public.mobile_deleted_targets(owner,target,kind) select student,item->>'id','deadline' from jsonb_array_elements(p->'deadlines') item where item->>'courseId'=target on conflict do nothing;
   a:=a||jsonb_build_object('courses',coalesce((select jsonb_agg(item) from jsonb_array_elements(a->'courses') item where item->>'id'<>target),'[]'),'revision',(a->>'revision')::integer+1);
   if p is not null then p:=p||jsonb_build_object('series',coalesce((select jsonb_agg(item) from jsonb_array_elements(p->'series') item where not coalesce(item->>'id'=any(ids),false)),'[]'),'deadlines',coalesce((select jsonb_agg(item) from jsonb_array_elements(p->'deadlines') item where item->>'courseId'<>target),'[]'),'attendance',coalesce((select jsonb_object_agg(key,value) from jsonb_each(coalesce(p->'attendance','{}')) where not coalesce(split_part(key,':',1)=any(ids),false)),'{}'),'revision',(p->>'revision')::integer+1);end if;
   if g is not null then g:=g||jsonb_build_object('courses',(g->'courses')-target,'revision',(g->>'revision')::integer+1);end if;
   if st is not null then st:=jsonb_set(st,'{sessions}',coalesce((select jsonb_agg(case when item->>'courseId'=target then item||jsonb_build_object('courseId',null,'courseName',case when item->>'status' in ('running','paused') then 'General study' else 'Deleted course' end) else item end) from jsonb_array_elements(st->'sessions') item),'[]'));end if;
 elsif preview.kind='timetable' then
   scope:=preview.args->>'scope';instant:=(preview.args->>'effective')::numeric;
   for s in select item from jsonb_array_elements(p->'series') item loop
     if (scope='subject' and s->'versions'->0->>'courseId'=preview.args->>'course' and s->'versions'->0->>'periodId'=preview.args->>'period') or (scope<>'subject' and s->>'id'=target) then
       if scope='single' then
         select item into v from jsonb_array_elements(s->'versions') item where item->>'from'<=preview.args->>'date' order by item->>'from' desc limit 1;
         e:=v||coalesce((select item from jsonb_array_elements(s->'exceptions') item where item->>'date'=preview.args->>'date'),'{}');
         e:=jsonb_build_object('date',preview.args->>'date','start',e->>'start','end',e->>'end','room',e->>'room','fold',e->>'fold','cancelled',true,'preserveAttendance',(preview.args->>'preserve')::boolean);
         s:=jsonb_set(s,'{exceptions}',coalesce((select jsonb_agg(item) from jsonb_array_elements(s->'exceptions') item where item->>'date'<>preview.args->>'date'),'[]')||jsonb_build_array(e));
         if not (preview.args->>'preserve')::boolean then
           field:=target||':'||(preview.args->>'date');
           p:=jsonb_set(p,'{attendanceAudit}',coalesce(p->'attendanceAudit','[]')||jsonb_build_array(jsonb_build_object('occurrence',field,'previous',p->'attendance'->field,'actor',student,'at',now(),'action','Voided cancelled class')));
           p:=jsonb_set(p,'{attendance}',coalesce(p->'attendance','{}')-field);
         end if;
       else
         s:=s||jsonb_build_object('removedFrom',least(coalesce((s->>'removedFrom')::numeric,instant),instant),'preservedDates',coalesce((select jsonb_agg(split_part(key,':',2)) from jsonb_each(coalesce(p->'attendance','{}')) where split_part(key,':',1)=s->>'id' and value->>'status'<>'Unmarked'),'[]'));
       end if;
     end if;
     changed:=changed||jsonb_build_array(s);
   end loop;
   p:=p||jsonb_build_object('series',changed,'revision',(p->>'revision')::integer+1);
 end if;
 if a is not null then update public.mobile_academics set document=a,updated_at=now() where owner=student;end if;
 if p is not null then update public.mobile_planner set document=p,updated_at=now() where owner=student;end if;
 if g is not null then update public.mobile_grading set document=g,updated_at=now() where owner=student;end if;
 if st is not null then update public.mobile_study set document=st,updated_at=now() where owner=student;end if;
 result:=jsonb_build_object('ok',true,'kind',preview.kind,'target',target,'impact',preview.impact);
 insert into public.mobile_control_receipts values(student,operation,token,result);
 return result;
end;$$;
revoke all on function public.mobile_controls_commit(uuid,uuid,text) from public;
grant execute on function public.mobile_controls_commit(uuid,uuid,text) to authenticated;
commit;

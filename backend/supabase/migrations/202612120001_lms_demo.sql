-- LMS demo class codes (spec 031, Task 9). What a teacher publishes in the demo reaches other phones through a
-- 6-digit code. New objects only; no existing table, function or policy is changed.
-- Every table is private and reached only through the four functions at the end of this file.
begin;
-- One class per account. used_at is the last use by the teacher or a student; 14 days later the class is gone.
-- version starts at the creation time in milliseconds, so a class that gets a reused code is always newer than the old one.
create table public.lms_demo_classes (
 owner uuid primary key references auth.users(id) on delete cascade,
 code text not null unique check(code ~ '^[1-9][0-9]{5}$'),
 version bigint not null default floor(extract(epoch from clock_timestamp())*1000)::bigint,
 used_at timestamptz not null default now()
);
create index lms_demo_classes_used on public.lms_demo_classes(used_at);
create table public.lms_demo_items (
 owner uuid not null references public.lms_demo_classes(owner) on delete cascade,
 id text not null,
 body jsonb not null check(octet_length(body::text)<=32768),
 version bigint not null,
 published_at timestamptz not null default clock_timestamp(),
 primary key(owner,id)
);
-- Wrong codes of the last hour. The same wrong code counts once, so a phone that still asks for an ended class is not blocked.
create table public.lms_demo_wrong_codes (
 owner uuid not null references auth.users(id) on delete cascade,
 code text not null,
 at timestamptz not null default now(),
 primary key(owner,code)
);
create index lms_demo_wrong_codes_at on public.lms_demo_wrong_codes(at);
alter table public.lms_demo_classes enable row level security;
alter table public.lms_demo_items enable row level security;
alter table public.lms_demo_wrong_codes enable row level security;
revoke all on public.lms_demo_classes,public.lms_demo_items,public.lms_demo_wrong_codes from public,anon,authenticated;

-- ---- internal helpers ----

-- Every refusal has a sentence for people (message) and a fixed word for the app (hint).
create function public.lms_demo_refuse(reason text,message text) returns void language plpgsql set search_path='' as $$
begin raise exception '%',message using errcode='22023',hint=reason; end$$;

-- The existing account check, then one call at a time per account, so parallel calls cannot pass a limit.
create function public.lms_demo_actor() returns uuid language plpgsql security definer set search_path='' as $$
begin
 perform public.mobile_require_google();
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,31));
 return auth.uid();
end$$;

-- There is no scheduler, so ended rows are removed when the functions are used. Rows another call is using are left.
create function public.lms_demo_clean() returns void language plpgsql security definer set search_path='' as $$
begin
 delete from public.lms_demo_classes where owner in
  (select c.owner from public.lms_demo_classes c where c.used_at<=now()-interval '14 days' limit 100 for update skip locked);
 delete from public.lms_demo_wrong_codes w using
  (select x.owner,x.code from public.lms_demo_wrong_codes x where x.at<=now()-interval '1 hour' limit 500 for update skip locked) old
  where w.owner=old.owner and w.code=old.code;
end$$;

-- The caller's class, locked; made when there is none. gen_random_uuid() is cryptographically random, random() is not.
create function public.lms_demo_open(actor uuid) returns public.lms_demo_classes
language plpgsql security definer set search_path='' as $$
declare class public.lms_demo_classes;
begin
 perform public.lms_demo_clean();
 delete from public.lms_demo_classes c where c.owner=actor and c.used_at<=now()-interval '14 days';
 update public.lms_demo_classes c set used_at=now() where c.owner=actor returning * into class;
 if found then return class; end if;
 for attempt in 1..50 loop
  insert into public.lms_demo_classes(owner,code)
   values(actor,(100000+('x'||substr(gen_random_uuid()::text,1,8))::bit(32)::bigint%900000)::text)
   on conflict(code) do nothing returning * into class;
  if found then return class; end if;
 end loop;
 raise exception 'No class code is free. Try again later.' using errcode='54000',hint='NO_CODE_FREE';
end$$;

-- Checks that never fail on a wrong type: they answer false.
create function public.lms_demo_is_text(value jsonb,low integer,high integer) returns boolean language sql immutable set search_path='' as $$
 select coalesce(case when jsonb_typeof(value)='string' then length(value#>>'{}')<=high and (low=0 or value#>>'{}' ~ '\S') end,false) $$;
create function public.lms_demo_is_id(value jsonb) returns boolean language sql immutable set search_path='' as $$
 select coalesce(case when jsonb_typeof(value)='string' then value#>>'{}' ~ '^[A-Za-z0-9_-]{1,100}$' end,false) $$;
create function public.lms_demo_is_int(value jsonb,low bigint,high bigint) returns boolean language sql immutable set search_path='' as $$
 select coalesce(case when jsonb_typeof(value)='number' then (value#>>'{}')::numeric between low and high and (value#>>'{}')::numeric%1=0 end,false) $$;
-- An object with exactly these keys.
create function public.lms_demo_has_keys(value jsonb,keys text[]) returns boolean language sql immutable set search_path='' as $$
 select coalesce(case when jsonb_typeof(value)='object' then value ?& keys and (select count(*) from jsonb_object_keys(value))=cardinality(keys) end,false) $$;

create function public.lms_demo_check_question(q jsonb) returns void language plpgsql set search_path='' as $$
declare options integer;
begin
 if not public.lms_demo_has_keys(q,array['id','kind','text','options','marks']) then
  perform public.lms_demo_refuse('BAD_QUESTION','A question must have exactly: id, kind, text, options, marks.'); end if;
 if not public.lms_demo_is_id(q->'id') then perform public.lms_demo_refuse('BAD_QUESTION','A question id is not valid.'); end if;
 if not public.lms_demo_is_text(q->'text',1,500) then
  perform public.lms_demo_refuse('BAD_QUESTION','A question must have 1 to 500 characters.'); end if;
 if not public.lms_demo_is_int(q->'marks',1,100) then
  perform public.lms_demo_refuse('BAD_QUESTION','Question marks must be a whole number from 1 to 100.'); end if;
 if jsonb_typeof(q->'options')<>'array' then perform public.lms_demo_refuse('BAD_QUESTION','Question options must be a list.'); end if;
 options:=jsonb_array_length(q->'options');
 if q->'kind'='"choice"' then
  if options not between 2 and 6 then perform public.lms_demo_refuse('BAD_QUESTION','A choice question must have 2 to 6 options.'); end if;
  if exists(select 1 from jsonb_array_elements(q->'options') o where not public.lms_demo_is_text(o,1,500)) then
   perform public.lms_demo_refuse('BAD_QUESTION','An option must have 1 to 500 characters.'); end if;
  if (select count(distinct btrim(o)) from jsonb_array_elements_text(q->'options') o)<>options then
   perform public.lms_demo_refuse('BAD_QUESTION','Options must be different.'); end if;
 elsif q->'kind' in ('"truefalse"','"short"') then
  -- No options here: the list could otherwise carry the expected answer.
  if options<>0 then perform public.lms_demo_refuse('BAD_QUESTION','Only choice questions have options.'); end if;
 else perform public.lms_demo_refuse('BAD_QUESTION','A question must be choice, truefalse or short.');
 end if;
end$$;

create function public.lms_demo_check_item(item jsonb) returns void language plpgsql set search_path='' as $$
declare kind text; q jsonb;
begin
 if item is null or jsonb_typeof(item)<>'object' then perform public.lms_demo_refuse('BAD_ITEM','The item must be an object.'); end if;
 if octet_length(item::text)>32768 then perform public.lms_demo_refuse('ITEM_TOO_LARGE','This item is too large. The limit is 32 KB.'); end if;
 if jsonb_path_exists(item,'$.**.correct') then
  perform public.lms_demo_refuse('HAS_ANSWERS','Correct answers must stay on the teacher''s phone.'); end if;
 if not public.lms_demo_has_keys(item,array['id','courseId','week','type','title','note','opens','due','marks','fileTypes',
   'allowLate','group','hasFile','quiz']) then
  perform public.lms_demo_refuse('BAD_ITEM','An item must have exactly: id, courseId, week, type, title, note, opens, due, marks, fileTypes, allowLate, group, hasFile, quiz.'); end if;
 if not public.lms_demo_is_id(item->'id') then perform public.lms_demo_refuse('BAD_ITEM','The item id is not valid.'); end if;
 if not public.lms_demo_is_id(item->'courseId') then perform public.lms_demo_refuse('BAD_ITEM','The course id is not valid.'); end if;
 if not public.lms_demo_is_int(item->'week',0,30) then perform public.lms_demo_refuse('BAD_ITEM','The week is not valid.'); end if;
 if jsonb_typeof(item->'type')<>'string' or item->>'type' not in ('assignment','project','quiz','notice') then
  perform public.lms_demo_refuse('BAD_ITEM','The type must be assignment, project, quiz or notice.'); end if;
 kind:=item->>'type';
 -- The app names a notice "New: " and the title of the item, so a notice may be a little longer.
 if not public.lms_demo_is_text(item->'title',1,case when kind='notice' then 170 else 160 end) then
  perform public.lms_demo_refuse('BAD_ITEM','The title must have 1 to 160 characters.'); end if;
 if not public.lms_demo_is_text(item->'note',0,5000) then
  perform public.lms_demo_refuse('BAD_ITEM','The instructions can be up to 5000 characters.'); end if;
 -- Dates are milliseconds, up to the year 2100. A due date in the past is accepted: the item may have waited for internet.
 if item->'opens'<>'null' and not public.lms_demo_is_int(item->'opens',0,4102444800000) then
  perform public.lms_demo_refuse('BAD_ITEM','The opening date is not valid.'); end if;
 if not (kind='notice' and item->'due'='null') and not public.lms_demo_is_int(item->'due',0,4102444800000) then
  perform public.lms_demo_refuse('BAD_ITEM','The due date is not valid.'); end if;
 if item->'opens'<>'null' and item->'due'<>'null' and item->'due'<=item->'opens' then
  perform public.lms_demo_refuse('BAD_ITEM','The due date must be after it opens.'); end if;
 if item->'marks'<>'null' and not public.lms_demo_is_int(item->'marks',1,1000) then
  perform public.lms_demo_refuse('BAD_ITEM','Marks must be a whole number from 1 to 1000.'); end if;
 if jsonb_typeof(item->'allowLate')<>'boolean' or jsonb_typeof(item->'hasFile')<>'boolean' then
  perform public.lms_demo_refuse('BAD_ITEM','allowLate and hasFile must be true or false.'); end if;
 if item->'group'<>'null' and (kind not in ('project','notice') or not public.lms_demo_is_text(item->'group',1,80)) then
  perform public.lms_demo_refuse('BAD_ITEM','The group is not valid.'); end if;
 if jsonb_typeof(item->'fileTypes')<>'array' then perform public.lms_demo_refuse('BAD_ITEM','The file types are not valid.'); end if;
 if not item->'fileTypes'<@'["pdf","docx","pptx","jpg","png","zip","cpp"]' or jsonb_array_length(item->'fileTypes')>7
   or (kind in ('assignment','project'))<>(jsonb_array_length(item->'fileTypes')>0) then
  perform public.lms_demo_refuse('BAD_ITEM','The file types are not valid.'); end if;

 if kind<>'quiz' then
  if item->'quiz'<>'null' then perform public.lms_demo_refuse('BAD_ITEM','Only a quiz has questions.'); end if;
  return;
 end if;
 if not public.lms_demo_has_keys(item->'quiz',array['minutes','questions']) then
  perform public.lms_demo_refuse('BAD_ITEM','A quiz must have exactly: minutes, questions.'); end if;
 if not public.lms_demo_is_int(item#>'{quiz,minutes}',1,180) then
  perform public.lms_demo_refuse('BAD_ITEM','The time limit must be 1 to 180 minutes.'); end if;
 if jsonb_typeof(item#>'{quiz,questions}')<>'array' then
  perform public.lms_demo_refuse('BAD_ITEM','A quiz must have 1 to 50 questions.'); end if;
 if jsonb_array_length(item#>'{quiz,questions}') not between 1 and 50 then
  perform public.lms_demo_refuse('BAD_ITEM','A quiz must have 1 to 50 questions.'); end if;
 for q in select value from jsonb_array_elements(item#>'{quiz,questions}') loop perform public.lms_demo_check_question(q); end loop;
 if (select count(distinct value->>'id') from jsonb_array_elements(item#>'{quiz,questions}'))<>jsonb_array_length(item#>'{quiz,questions}') then
  perform public.lms_demo_refuse('BAD_QUESTION','Every question needs its own id.'); end if;
end$$;

-- What the teacher's app needs to know about its own class.
create function public.lms_demo_mine(actor uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('code',c.code,'version',c.version,
  'ids',coalesce((select jsonb_agg(i.id order by i.published_at,i.id) from public.lms_demo_items i where i.owner=c.owner),'[]'::jsonb))
 from public.lms_demo_classes c where c.owner=actor $$;

-- ---- the four functions the app calls ----

-- Get my class code; it is made at the first call and stays the same while the class is used.
create function public.lms_demo_class() returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=public.lms_demo_actor();
begin
 perform public.lms_demo_open(actor);
 return public.lms_demo_mine(actor);
end$$;

-- Add one item, or replace my item with the same id. Sending the same item again changes nothing.
create function public.lms_demo_save(item jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
declare actor uuid:=public.lms_demo_actor(); class public.lms_demo_classes; before jsonb;
begin
 perform public.lms_demo_check_item(item);
 class:=public.lms_demo_open(actor);
 select i.body into before from public.lms_demo_items i where i.owner=actor and i.id=item->>'id';
 if before is null and (select count(*) from public.lms_demo_items i where i.owner=actor)>=50 then
  perform public.lms_demo_refuse('CLASS_FULL','A class can have up to 50 items. Remove one first.'); end if;
 if before is distinct from item then
  update public.lms_demo_classes c set version=c.version+1 where c.owner=actor returning * into class;
  insert into public.lms_demo_items(owner,id,body,version) values(actor,item->>'id',item,class.version)
   on conflict(owner,id) do update set body=excluded.body,version=excluded.version;
 end if;
 return public.lms_demo_mine(actor);
end$$;

-- Remove my items with these ids. Ids that are not there are ignored, so a retry is safe. Never makes a class.
create function public.lms_demo_remove(ids text[]) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=public.lms_demo_actor();
begin
 if ids is null or cardinality(ids)>50 then perform public.lms_demo_refuse('BAD_IDS','Give the ids of 0 to 50 items.'); end if;
 -- The class row first: a student never sees the new version without the removal.
 perform 1 from public.lms_demo_classes c where c.owner=actor and c.used_at>now()-interval '14 days' for update;
 if not found then return jsonb_build_object('code',null,'version',null,'ids','[]'::jsonb); end if;
 delete from public.lms_demo_items i where i.owner=actor and i.id=any(ids);
 update public.lms_demo_classes c set used_at=now(),version=c.version+case when found then 1 else 0 end where c.owner=actor;
 return public.lms_demo_mine(actor);
end$$;

-- Read a class by its code. items: what changed after `since`. ids: everything that is published now, oldest first.
-- A wrong code is an answer, not an error: an error would undo the row that counts it.
create function public.lms_demo_read(code text,since bigint default 0) returns jsonb
language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
declare actor uuid:=public.lms_demo_actor(); wanted text:=$1; after bigint:=coalesce($2,0); wrong integer; oldest timestamptz; result jsonb;
begin
 if wanted is null or wanted !~ '^[0-9]{6}$' then perform public.lms_demo_refuse('BAD_CODE','Enter the 6 digits of the class code.'); end if;
 -- At the limit a right code is refused too, otherwise guessing could go on.
 select count(*),min(w.at) into wrong,oldest from public.lms_demo_wrong_codes w where w.owner=actor and w.at>now()-interval '1 hour';
 if wrong>=30 then
  return jsonb_build_object('status','limited','retryAt',floor(extract(epoch from oldest+interval '1 hour')*1000)::bigint); end if;
 -- One statement, so the version, the ids and the items belong together.
 select jsonb_build_object('status','ok','version',c.version,
   'ids',coalesce(jsonb_agg(i.id order by i.published_at,i.id) filter(where i.id is not null),'[]'::jsonb),
   'items',coalesce(jsonb_agg(i.body||jsonb_build_object('publishedAt',floor(extract(epoch from i.published_at)*1000)::bigint)
     order by i.published_at,i.id) filter(where i.version>after or after>c.version),'[]'::jsonb))
  into result from public.lms_demo_classes c left join public.lms_demo_items i on i.owner=c.owner
  where c.code=wanted and c.used_at>now()-interval '14 days' group by c.owner;
 if result is null then
  perform public.lms_demo_clean();
  insert into public.lms_demo_wrong_codes as w(owner,code) values(actor,wanted)
   on conflict(owner,code) do update set at=now() where w.at<=now()-interval '1 hour';
  return jsonb_build_object('status','not-found');
 end if;
 -- Phones ask every 15 seconds; one write an hour is enough to keep the class.
 update public.lms_demo_classes c set used_at=now() where c.code=wanted and c.used_at<now()-interval '1 hour' and c.used_at>now()-interval '14 days';
 return result;
end$$;

do $$ declare f regprocedure; begin
 for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'lms\_demo\_%' loop
  execute format('revoke all on function %s from public,anon,authenticated',f);
 end loop;
end$$;
grant execute on function public.lms_demo_class(),public.lms_demo_save(jsonb),public.lms_demo_remove(text[]),public.lms_demo_read(text,bigint) to authenticated;
commit;

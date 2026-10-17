begin;
create table public.mobile_journal_entries(
 owner uuid not null references auth.users(id) on delete cascade,
 id uuid not null, document jsonb not null, revision bigint not null,
 operation uuid not null, primary key(owner,id)
);
alter table public.mobile_journal_entries enable row level security;
revoke all on public.mobile_journal_entries from anon,authenticated;
grant select on public.mobile_journal_entries to authenticated;
create policy "Owner reads private journal" on public.mobile_journal_entries for select to authenticated using(owner=auth.uid());
create function public.mutate_mobile_journal(change jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare student uuid:=auth.uid(); prior public.mobile_journal_entries; doc jsonb;
begin
 perform public.mobile_require_google();
 if student is null or change->>'owner' is distinct from student::text then raise exception 'Journal account changed' using errcode='28000'; end if;
 if octet_length(change::text)>4000000 or char_length(change->>'title')>160 or char_length(change->>'body')>50000 or (change->>'date')::date is null or (change->>'revision')::bigint<1 then raise exception 'Check journal fields'; end if;
 perform pg_advisory_xact_lock(hashtextextended(student::text||(change->>'id'),0));
 select * into prior from public.mobile_journal_entries where owner=student and id=(change->>'id')::uuid for update;
 if prior.operation=(change->>'operation')::uuid then return jsonb_build_object('entry',prior.document); end if;
 if coalesce(prior.revision,0)<>(change->>'baseRevision')::bigint then return jsonb_build_object('conflict',true,'entry',prior.document); end if;
 doc=change-'operation'-'baseRevision';
 if coalesce((doc->>'deleted')::boolean,false) then doc=doc||jsonb_build_object('body','','title','','mood','','tags','[]'::jsonb,'attachments','[]'::jsonb,'courseId',''); end if;
 insert into public.mobile_journal_entries(owner,id,document,revision,operation) values(student,(doc->>'id')::uuid,doc,(doc->>'revision')::bigint,(change->>'operation')::uuid)
 on conflict(owner,id) do update set document=excluded.document,revision=excluded.revision,operation=excluded.operation;
 return jsonb_build_object('entry',doc);
end;$$;
revoke all on function public.mutate_mobile_journal(jsonb) from public,anon;
grant execute on function public.mutate_mobile_journal(jsonb) to authenticated;

alter table public.mobile_course_notes drop constraint mobile_course_notes_category_check;
alter table public.mobile_course_notes add constraint mobile_course_notes_category_check check(category in ('Lecture','Revision','Other'));
alter table public.mobile_course_notes add column attachments jsonb not null default '[]';
alter table public.mobile_course_notes add column related_topic text not null default '';
alter table public.mobile_course_notes add column operation uuid;
create or replace function public.mutate_mobile_note(change jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare student uuid:=auth.uid(); saved public.mobile_course_notes; prior public.mobile_course_notes;
begin
 perform public.mobile_require_google();
 if student is null or change->>'owner' is distinct from student::text then raise exception 'Note account changed' using errcode='28000'; end if;
 if octet_length(change::text)>4000000 or char_length(trim(change->>'title')) not between 1 and 160 or char_length(change->>'content')>50000 or change->>'category' not in ('Lecture','Revision','Other') or (change->>'noteDate')::date is null then raise exception 'Check the note fields' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended(student::text||(change->>'id'),1));
 select * into prior from public.mobile_course_notes where owner=student and id=(change->>'id')::uuid for update;
 if prior.operation=(change->>'operation')::uuid then return to_jsonb(prior); end if;
 if coalesce(prior.revision,0)<>coalesce((change->>'baseRevision')::bigint,(change->>'revision')::bigint-1) then return jsonb_build_object('conflict',true,'entry',to_jsonb(prior)); end if;
 insert into public.mobile_course_notes(owner,id,course_id,title,content,category,pinned,draft,ai_assisted,note_date,revision,deleted,created_at,updated_at,attachments,related_topic,operation)
 values(student,(change->>'id')::uuid,(change->>'courseId')::uuid,trim(change->>'title'),change->>'content',change->>'category',(change->>'pinned')::boolean,(change->>'draft')::boolean,(change->>'aiAssisted')::boolean,(change->>'noteDate')::date,(change->>'revision')::bigint,coalesce((change->>'deleted')::boolean,false),to_timestamp((change->>'createdAt')::numeric/1000),to_timestamp((change->>'updatedAt')::numeric/1000),coalesce(change->'attachments',prior.attachments,'[]'),coalesce(change->>'relatedTopic',prior.related_topic,''),(change->>'operation')::uuid)
 on conflict(owner,id) do update set course_id=excluded.course_id,title=excluded.title,content=excluded.content,category=excluded.category,pinned=excluded.pinned,draft=excluded.draft,ai_assisted=excluded.ai_assisted,note_date=excluded.note_date,revision=excluded.revision,deleted=excluded.deleted,updated_at=excluded.updated_at,attachments=excluded.attachments,related_topic=excluded.related_topic,operation=excluded.operation returning * into saved;
 return to_jsonb(saved);
end;$$;
commit;

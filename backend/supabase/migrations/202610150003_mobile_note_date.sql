begin;
alter table public.mobile_course_notes add column note_date date;
update public.mobile_course_notes set note_date=created_at::date where note_date is null;
alter table public.mobile_course_notes alter column note_date set not null;
create or replace function public.mutate_mobile_note(change jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare student uuid:=auth.uid(); saved public.mobile_course_notes;
begin
 perform public.mobile_require_google();
 if student is null or change->>'owner' is distinct from student::text then raise exception 'Note account changed' using errcode='28000'; end if;
 if octet_length(change::text)>100000 or char_length(trim(change->>'title')) not between 1 and 160 or char_length(change->>'content')>50000 or change->>'category' not in ('Lecture','Revision') or (change->>'noteDate')::date is null then raise exception 'Check the note fields' using errcode='22023'; end if;
 insert into public.mobile_course_notes(owner,id,course_id,title,content,category,pinned,draft,ai_assisted,note_date,revision,deleted,created_at,updated_at)
 values(student,(change->>'id')::uuid,(change->>'courseId')::uuid,trim(change->>'title'),change->>'content',change->>'category',(change->>'pinned')::boolean,(change->>'draft')::boolean,(change->>'aiAssisted')::boolean,(change->>'noteDate')::date,(change->>'revision')::bigint,(change->>'deleted')::boolean,to_timestamp((change->>'createdAt')::numeric/1000),to_timestamp((change->>'updatedAt')::numeric/1000))
 on conflict(owner,id) do update set course_id=excluded.course_id,title=excluded.title,content=excluded.content,category=excluded.category,pinned=excluded.pinned,draft=excluded.draft,ai_assisted=excluded.ai_assisted,note_date=excluded.note_date,revision=excluded.revision,deleted=excluded.deleted,updated_at=excluded.updated_at
 where public.mobile_course_notes.revision<excluded.revision returning * into saved;
 if saved.id is null then select * into saved from public.mobile_course_notes where owner=student and id=(change->>'id')::uuid; end if;
 return to_jsonb(saved);
end;$$;
revoke all on function public.mutate_mobile_note(jsonb) from public,anon;
grant execute on function public.mutate_mobile_note(jsonb) to authenticated;
commit;

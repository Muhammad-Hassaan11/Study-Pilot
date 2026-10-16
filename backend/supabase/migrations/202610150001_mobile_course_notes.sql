begin;
create table public.mobile_course_notes(
 owner uuid not null references auth.users(id) on delete cascade,
 id uuid not null, course_id uuid not null, title text not null, content text not null,
 category text not null check(category in ('Lecture','Revision')), pinned boolean not null default false,
 draft boolean not null default false, ai_assisted boolean not null default false,
 revision bigint not null, deleted boolean not null default false,
 created_at timestamptz not null, updated_at timestamptz not null,
 primary key(owner,id)
);
alter table public.mobile_course_notes enable row level security;
grant select on public.mobile_course_notes to authenticated;
create policy "Read own course notes" on public.mobile_course_notes for select to authenticated using(auth.uid()=owner);
create function public.mutate_mobile_note(change jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare student uuid:=auth.uid(); saved public.mobile_course_notes;
begin
 perform public.mobile_require_google();
 if student is null or change->>'owner' is distinct from student::text then raise exception 'Note account changed' using errcode='28000'; end if;
 if octet_length(change::text)>100000 or char_length(trim(change->>'title')) not between 1 and 160 or char_length(change->>'content')>50000 or change->>'category' not in ('Lecture','Revision') then raise exception 'Check the note fields' using errcode='22023'; end if;
 insert into public.mobile_course_notes(owner,id,course_id,title,content,category,pinned,draft,ai_assisted,revision,deleted,created_at,updated_at)
 values(student,(change->>'id')::uuid,(change->>'courseId')::uuid,trim(change->>'title'),change->>'content',change->>'category',(change->>'pinned')::boolean,(change->>'draft')::boolean,(change->>'aiAssisted')::boolean,(change->>'revision')::bigint,(change->>'deleted')::boolean,to_timestamp((change->>'createdAt')::numeric/1000),to_timestamp((change->>'updatedAt')::numeric/1000))
 on conflict(owner,id) do update set title=excluded.title,content=excluded.content,category=excluded.category,pinned=excluded.pinned,draft=excluded.draft,ai_assisted=excluded.ai_assisted,revision=excluded.revision,deleted=excluded.deleted,updated_at=excluded.updated_at
 where public.mobile_course_notes.revision<excluded.revision
 returning * into saved;
 if saved.id is null then select * into saved from public.mobile_course_notes where owner=student and id=(change->>'id')::uuid; end if;
 return to_jsonb(saved);
end;$$;
revoke all on function public.mutate_mobile_note(jsonb) from public,anon;
grant execute on function public.mutate_mobile_note(jsonb) to authenticated;
commit;

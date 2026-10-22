begin;

-- 202610150003 may be applied after 202610170001 on installations where the
-- original notes migrations were run manually. Restore the latest mutation
-- contract after note_date has been added.
create or replace function public.mutate_mobile_note(change jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  student uuid:=auth.uid();
  saved public.mobile_course_notes;
  prior public.mobile_course_notes;
begin
  perform public.mobile_require_google();
  if student is null or change->>'owner' is distinct from student::text then
    raise exception 'Note account changed' using errcode='28000';
  end if;
  if octet_length(change::text)>4000000
    or char_length(trim(change->>'title')) not between 1 and 160
    or char_length(change->>'content')>50000
    or change->>'category' not in ('Lecture','Revision','Other')
    or (change->>'noteDate')::date is null then
    raise exception 'Check the note fields' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(student::text||(change->>'id'),1));
  select * into prior from public.mobile_course_notes
    where owner=student and id=(change->>'id')::uuid for update;
  if prior.operation=(change->>'operation')::uuid then
    return to_jsonb(prior);
  end if;
  if coalesce(prior.revision,0)<>coalesce((change->>'baseRevision')::bigint,(change->>'revision')::bigint-1) then
    return jsonb_build_object('conflict',true,'entry',to_jsonb(prior));
  end if;
  insert into public.mobile_course_notes(
    owner,id,course_id,title,content,category,pinned,draft,ai_assisted,
    note_date,revision,deleted,created_at,updated_at,attachments,related_topic,operation
  ) values(
    student,(change->>'id')::uuid,(change->>'courseId')::uuid,trim(change->>'title'),
    change->>'content',change->>'category',(change->>'pinned')::boolean,
    (change->>'draft')::boolean,(change->>'aiAssisted')::boolean,
    (change->>'noteDate')::date,(change->>'revision')::bigint,
    coalesce((change->>'deleted')::boolean,false),
    to_timestamp((change->>'createdAt')::numeric/1000),
    to_timestamp((change->>'updatedAt')::numeric/1000),
    coalesce(change->'attachments',prior.attachments,'[]'),
    coalesce(change->>'relatedTopic',prior.related_topic,''),
    (change->>'operation')::uuid
  )
  on conflict(owner,id) do update set
    course_id=excluded.course_id,title=excluded.title,content=excluded.content,
    category=excluded.category,pinned=excluded.pinned,draft=excluded.draft,
    ai_assisted=excluded.ai_assisted,note_date=excluded.note_date,
    revision=excluded.revision,deleted=excluded.deleted,updated_at=excluded.updated_at,
    attachments=excluded.attachments,related_topic=excluded.related_topic,
    operation=excluded.operation
  returning * into saved;
  return to_jsonb(saved);
end;
$$;

revoke all on function public.mutate_mobile_note(jsonb) from public,anon;
grant execute on function public.mutate_mobile_note(jsonb) to authenticated;

commit;

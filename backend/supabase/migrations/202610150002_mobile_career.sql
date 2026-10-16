begin;
create table public.mobile_career_applications(owner uuid not null references auth.users(id) on delete cascade,id uuid not null,document jsonb not null,revision bigint not null default 1,updated_at timestamptz not null default now(),primary key(owner,id));
alter table public.mobile_career_applications enable row level security;
create policy "career_select_own" on public.mobile_career_applications for select to authenticated using(owner=auth.uid());
revoke all on public.mobile_career_applications from public,anon;
grant select on public.mobile_career_applications to authenticated;
create function public.mutate_mobile_career(change jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare student uuid:=auth.uid(); app_id uuid; incoming bigint; current_revision bigint; result jsonb;
begin
 perform public.mobile_require_google();
 if student is null then raise exception 'Sign in to sync' using errcode='28000'; end if;
 if jsonb_typeof(change) is distinct from 'object' or octet_length(change::text)>500000 then raise exception 'Invalid career application' using errcode='22023'; end if;
 app_id:=(change->>'id')::uuid; incoming:=coalesce((change->>'revision')::bigint,0);
 if change->>'owner' is distinct from student::text or (coalesce((change->>'draft')::boolean,false)=false and (nullif(btrim(change->>'company'),'') is null or nullif(btrim(change->>'title'),'') is null)) or change->>'status' not in ('Saved','Applied','Assessment','Interview','Offer','Rejected','Withdrawn') then raise exception 'Invalid career application' using errcode='22023'; end if;
 select revision into current_revision from public.mobile_career_applications where owner=student and id=app_id for update;
 if found and incoming<=current_revision then select document into result from public.mobile_career_applications where owner=student and id=app_id; return result; end if;
 insert into public.mobile_career_applications(owner,id,document,revision,updated_at) values(student,app_id,change-'operation',incoming,now()) on conflict(owner,id) do update set document=excluded.document,revision=excluded.revision,updated_at=now();
 return change-'operation';
end;$$;
revoke all on function public.mutate_mobile_career(jsonb) from public,anon;
grant execute on function public.mutate_mobile_career(jsonb) to authenticated;
commit;

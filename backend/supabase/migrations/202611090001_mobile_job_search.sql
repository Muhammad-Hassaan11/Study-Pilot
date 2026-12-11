-- Career job search (spec mobile/023 Part D). The Jooble free key has a lifetime quota, so results are
-- cached per query and every real provider call is logged for per-student and daily limits.
-- Only the mobile-job-search Edge Function (service role) reads or writes these tables.
create table public.mobile_job_search_cache(
 key text primary key,
 results jsonb not null,
 created_at timestamptz not null default now()
);
create table public.mobile_job_search_log(
 id bigint generated always as identity primary key,
 owner uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now()
);
create index mobile_job_search_log_owner_time on public.mobile_job_search_log(owner,created_at);
create index mobile_job_search_log_time on public.mobile_job_search_log(created_at);
alter table public.mobile_job_search_cache enable row level security;
alter table public.mobile_job_search_log enable row level security;
revoke all on public.mobile_job_search_cache from public,anon,authenticated;
revoke all on public.mobile_job_search_log from public,anon,authenticated;

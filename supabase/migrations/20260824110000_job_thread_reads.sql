-- Per-user high-water mark for job message threads, so the app can show an
-- unread indicator on the jobs list. Deliberately NOT added to the PowerSync
-- publication/sync-rules — unread badges are allowed to need connectivity,
-- and this keeps a small, high-churn table off the sync path entirely (see
-- JOB_MESSAGING_SCOPE.md).
create table if not exists job_thread_reads (
  profile_id   uuid not null references profiles(id) on delete cascade,
  job_id       uuid not null references jobs(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (profile_id, job_id)
);

alter table job_thread_reads enable row level security;

create policy "own thread reads" on job_thread_reads
  for all using (profile_id = auth.uid()) with check (profile_id = auth.uid());

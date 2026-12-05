-- Spam signup cleanup — IndustryForms production (project quidcdrnzjwarrqdpyao)
-- Attack window: 2026-09-30 18:22 UTC → 2026-10-01 09:49 UTC, ~155,059 fake trial signups
-- whose name was "🌶️70.000TL…bonusla…https://bit.ly/3T62CBe🌶️".
-- Checked 2026-10-15: none of these companies has customers, jobs, quotes, invoices, POs,
-- timesheets, a Stripe ID, or a real (non-spam) user. Audit list: deleted_ids.csv (same folder).
--
-- Run in Supabase Dashboard → SQL Editor, one step at a time.

-- ── STEP 0 — run once. Without this index every delete scans all of companies
-- (the "referred_by_company_id ... statement timeout" error). Same as migration
-- 20261015100000_index_companies_referred_by.sql, so `supabase db push` later is a no-op.
create index if not exists companies_referred_by_company_id_idx on public.companies (referred_by_company_id);
create index if not exists job_invitations_contractor_company_id_idx on public.job_invitations (contractor_company_id);
create index if not exists job_links_contractor_company_id_idx on public.job_links (contractor_company_id);
create index if not exists job_links_subcontractor_company_id_idx on public.job_links (subcontractor_company_id);

-- ── STEP 1 — delete spam companies, 5,000 per run. ───────────────────────────
-- Deleting a company cascades to its profile, job statuses, cost categories, email log etc.
-- Click Run repeatedly until it reports 0 rows. (~31 runs.)
set statement_timeout = '10min';
delete from public.companies c
where c.id in (
  select p.company_id from public.profiles p
  where (p.full_name ilike '%bit.ly%' or p.full_name ilike '%bonusla%')
  limit 5000
)
-- guard: never touch a company that has any real user
and not exists (
  select 1 from public.profiles r
  where r.company_id = c.id and not (r.full_name ilike '%bit.ly%' or r.full_name ilike '%bonusla%')
);

-- ── STEP 2 — delete the spam login users (run after STEP 1 reaches 0). ─────────
-- Spam users no longer have a profile. Real users all have one, and none signed up in this window.
-- Run repeatedly until 0 rows.
set statement_timeout = '10min';
delete from auth.users u
where u.id in (
  select u2.id from auth.users u2
  where u2.created_at >= '2026-09-30 18:22:00+00'
    and u2.created_at <  '2026-10-01 09:50:00+00'
    and not exists (select 1 from public.profiles p where p.id = u2.id)
  limit 20000
);

-- ── STEP 3 — check. Expect: spam_profiles 0, spam_users 0, real_profiles 6. ──
select
  (select count(*) from public.profiles where full_name ilike '%bit.ly%' or full_name ilike '%bonusla%') as spam_profiles,
  (select count(*) from auth.users where created_at >= '2026-09-30 18:22:00+00' and created_at < '2026-10-01 09:50:00+00') as spam_users,
  (select count(*) from public.profiles) as real_profiles,
  (select count(*) from public.companies) as companies_left;

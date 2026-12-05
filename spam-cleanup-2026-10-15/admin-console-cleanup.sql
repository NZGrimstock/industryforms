-- Spam signup cleanup — ADMIN CONSOLE (industryforms-admin's own Supabase project,
-- NOT the IndustryForms app project quidcdrnzjwarrqdpyao).
-- Each spam trial hit POST /api/signup → a `subscribers` row (name = the spam text) and an
-- `email_sequence_enrollments` row (the daily 03:00 email-sequences cron mails those).
-- The 04:00 sync-tradiee-companies cron may also have upserted rows keyed by tradiee_company_id
-- for companies that no longer exist. Real IndustryForms companies remaining (14) are listed below.
-- Run one step at a time in Supabase Dashboard → SQL Editor for the admin project.

-- ── STEP 0 — preview (changes nothing) ──────────────────────────────────────
select
  (select count(*) from public.subscribers where name ilike '%bit.ly%' or name ilike '%bonusla%') as spam_named_subscribers,
  (select count(*) from public.email_sequence_enrollments where recipient_name ilike '%bit.ly%' or recipient_name ilike '%bonusla%') as spam_enrolments,
  (select count(*) from public.email_sequence_enrollments where status = 'active' and (recipient_name ilike '%bit.ly%' or recipient_name ilike '%bonusla%')) as spam_enrolments_still_active,
  (select count(*) from public.subscribers s where s.tradiee_company_id is not null and s.tradiee_company_id not in (
      '34fc7d0f-06c6-4613-86b2-c56396948f10','7d82123a-bd17-4083-89ed-ac062a22b470','c06dae66-9950-48d5-98fa-f84ef5f52ae3',
      '75449bd6-8195-4dee-8fd5-efd510dd0846','5f606b7b-3b47-4a19-9478-90be7efe557f','4998420e-43b3-45fb-b183-b11a72648bd3',
      'eb196b35-ed40-46be-848b-24c2262c49b9','492ccbfa-ec11-4e1e-b1b0-63731387e59e','cd19ddc6-2ca0-43af-ab28-6adce81f5088',
      '008865fb-2d71-44d8-bf7a-0688ce73ba8e','e5af740b-0c2c-45ba-a28d-7c1809cb3a05','0870c36d-cf69-4ad3-9f26-36f8909f87c5',
      '2de6acdd-b775-433e-a9c4-3ef99e642c36','dd36bf0d-2917-43d6-80cb-3a0f534783bc')) as synced_rows_for_deleted_companies,
  (select count(*) from public.subscribers) as all_subscribers;

-- ── STEP 1 — stop the sequence emails first (run until 0 rows) ──────────────
set statement_timeout = '10min';
delete from public.email_sequence_enrollments
where id in (
  select id from public.email_sequence_enrollments
  where recipient_name ilike '%bit.ly%' or recipient_name ilike '%bonusla%'
  limit 20000
);

-- ── STEP 2 — delete spam-named subscribers (run until 0 rows) ───────────────
-- Notes cascade; any campaign/lead references to them are set to null.
set statement_timeout = '10min';
delete from public.subscribers
where id in (
  select id from public.subscribers
  where name ilike '%bit.ly%' or name ilike '%bonusla%'
  limit 20000
);

-- ── STEP 3 — delete synced rows whose IndustryForms company no longer exists (run until 0) ──
-- Only rows the sync job created (tradiee_company_id set). Manually-entered CRM leads are never touched.
set statement_timeout = '10min';
delete from public.subscribers
where id in (
  select id from public.subscribers s
  where s.tradiee_company_id is not null and s.tradiee_company_id not in (
      '34fc7d0f-06c6-4613-86b2-c56396948f10','7d82123a-bd17-4083-89ed-ac062a22b470','c06dae66-9950-48d5-98fa-f84ef5f52ae3',
      '75449bd6-8195-4dee-8fd5-efd510dd0846','5f606b7b-3b47-4a19-9478-90be7efe557f','4998420e-43b3-45fb-b183-b11a72648bd3',
      'eb196b35-ed40-46be-848b-24c2262c49b9','492ccbfa-ec11-4e1e-b1b0-63731387e59e','cd19ddc6-2ca0-43af-ab28-6adce81f5088',
      '008865fb-2d71-44d8-bf7a-0688ce73ba8e','e5af740b-0c2c-45ba-a28d-7c1809cb3a05','0870c36d-cf69-4ad3-9f26-36f8909f87c5',
      '2de6acdd-b775-433e-a9c4-3ef99e642c36','dd36bf0d-2917-43d6-80cb-3a0f534783bc')
  limit 20000
);

-- ── STEP 4 — check. Expect the first four columns to be 0. ──────────────────
-- (Re-run STEP 0.)
